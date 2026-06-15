import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, getDocs, updateDoc, writeBatch } from "firebase/firestore";
import fs from "fs";
import path from "path";

async function main() {
  console.log("[MIGRATION SCRIPT] Starting programmatic lead transfer...");

  // Load Firebase Config
  let firebaseConfig: any;
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    console.log(`[MIGRATION SCRIPT] Loading config from: ${configPath}`);
    firebaseConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch (err: any) {
    console.error("[MIGRATION SCRIPT] FAILED TO LOAD FIREBASE CONFIG:", err.message);
    process.exit(1);
  }

  // Initialize Firebase Client SDK
  const firebaseApp = initializeApp(firebaseConfig);
  const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  console.log(`[MIGRATION SCRIPT] Firebase initialized. Project: ${firebaseConfig.projectId}, Database: ${firebaseConfig.firestoreDatabaseId}`);

  try {
    // 1. Fetch Operators
    const operatorsSnap = await getDocs(collection(db, "operators"));
    const ops = operatorsSnap.docs.map(d => ({ id: d.id, ...d.data() as any }));
    console.log(`[MIGRATION SCRIPT] Loaded ${ops.length} operators.`);

    // 2. Fetch Users
    const usersSnap = await getDocs(collection(db, "users"));
    const usersList = usersSnap.docs.map(d => ({ id: d.id, ...d.data() as any }));
    console.log(`[MIGRATION SCRIPT] Loaded ${usersList.length} users.`);

    // 3. Define the filtering arrays and IDs for Dilnoza, Asqarjon, Sevinch
    const dilnozaIds = ops
      .filter(o => o.name?.toLowerCase().includes("dilnoza"))
      .map(o => o.id);

    const asqarIds = ops
      .filter(o => o.name?.toLowerCase().includes("asqar") || o.name?.toLowerCase().includes("qudratov"))
      .map(o => o.id);

    console.log("[MIGRATION SCRIPT] Dilnoza Operator IDs found:", dilnozaIds);
    console.log("[MIGRATION SCRIPT] Asqarjon Operator IDs found:", asqarIds);

    // Sevinch properties (verified)
    const targetSevinchId = "zk66t2gCFtgTexgRD6uHC6Cw7G82";
    const targetSevinchName = "Sevinch";

    // 4. Fetch All Leads
    const leadsSnap = await getDocs(collection(db, "leads"));
    const allLeads = leadsSnap.docs.map(d => ({ id: d.id, ...d.data() as any }));
    console.log(`[MIGRATION SCRIPT] Loaded ${allLeads.length} leads total.`);

    // 5. Query / Filter transferrable leads
    // Leads to transfer MUST have status 'unanswered', 'negotiating', 'interview'
    const transferrableStatuses = ['unanswered', 'negotiating', 'interview'];

    const transferrableDilnoza = allLeads.filter(l => {
      const matchesId = l.operatorId && dilnozaIds.includes(l.operatorId);
      const matchesName = l.operatorName?.toLowerCase().includes("dilnoza");
      const isTransferrable = transferrableStatuses.includes(l.status);
      return (matchesId || matchesName) && isTransferrable;
    });

    const transferrableAsqar = allLeads.filter(l => {
      const matchesId = l.operatorId && asqarIds.includes(l.operatorId);
      const matchesName = l.operatorName?.toLowerCase().includes("asqar") || l.operatorName?.toLowerCase().includes("qudratov");
      const isTransferrable = transferrableStatuses.includes(l.status);
      return (matchesId || matchesName) && isTransferrable;
    });

    console.log(`[MIGRATION SCRIPT] Found ${transferrableDilnoza.length} transferrable active leads for Dilnoza.`);
    console.log(`[MIGRATION SCRIPT] Found ${transferrableAsqar.length} transferrable active leads for Asqarjon.`);

    // 6. Perform the updates
    let dilnozaTransferredCount = 0;
    for (const lead of transferrableDilnoza) {
      console.log(`   --> [DILNOZA TRANSFER] Lead ${lead.fullName} (${lead.id}) - status: ${lead.status} moving to Sevinch...`);
      await updateDoc(doc(db, "leads", lead.id), {
        operatorId: targetSevinchId,
        operatorName: targetSevinchName,
        isTransferred: true,
        transferredFrom: lead.operatorName || "Dilnoza Khamrayeva",
        updatedAt: new Date()
      });
      dilnozaTransferredCount++;
    }

    let asqarTransferredCount = 0;
    for (const lead of transferrableAsqar) {
      console.log(`   --> [ASQAR TRANSFER] Lead ${lead.fullName} (${lead.id}) - status: ${lead.status} moving to Sevinch...`);
      await updateDoc(doc(db, "leads", lead.id), {
        operatorId: targetSevinchId,
        operatorName: targetSevinchName,
        isTransferred: true,
        transferredFrom: lead.operatorName || "Asqarjon Qudratov",
        updatedAt: new Date()
      });
      asqarTransferredCount++;
    }

    console.log(`[MIGRATION SCRIPT] Transfer process complete. Transferred ${dilnozaTransferredCount} from Dilnoza and ${asqarTransferredCount} from Asqarjon.`);

    // 7. Write the updated diagnostic file to db_diagnostic.txt
    const finalLeadsSnap = await getDocs(collection(db, "leads"));
    const finalLeads = finalLeadsSnap.docs.map(d => ({ id: d.id, ...d.data() as any }));

    const finalDilnozaLeadsById = finalLeads.filter(l => dilnozaIds.includes(l.operatorId || ''));
    const finalDilnozaLeadsByName = finalLeads.filter(l => l.operatorName?.toLowerCase().includes("dilnoza"));

    const finalAsqarLeadsById = finalLeads.filter(l => asqarIds.includes(l.operatorId || ''));
    const finalAsqarLeadsByName = finalLeads.filter(l => l.operatorName?.toLowerCase().includes("asqar") || l.operatorName?.toLowerCase().includes("qudratov"));

    const finalSevinchLeadsById = finalLeads.filter(l => l.operatorId === targetSevinchId);
    const finalSevinchLeadsByName = finalLeads.filter(l => l.operatorName?.toLowerCase().includes("sevinch"));

    const diagnosticInfo = {
      timestamp: new Date().toISOString(),
      totalLeadsInDb: finalLeads.length,
      operators: ops.map(o => ({ id: o.id, name: o.name, role: o.role, businessId: o.businessId })),
      users: usersList.map(u => ({ id: u.id, fullName: u.fullName || u.name, role: u.role, businessId: u.businessId, email: u.email })),
      sevinchUser: usersList.find(u => u.fullName?.toLowerCase().includes("sevinch")),
      sevinchOp: ops.find(o => o.name?.toLowerCase().includes("sevinch")),
      dilnozaLeads: {
        byIdCount: finalDilnozaLeadsById.length,
        byNameCount: finalDilnozaLeadsByName.length,
        statusBreakdown: finalDilnozaLeadsByName.reduce((acc, l) => ({ ...acc, [l.status]: (acc[l.status] || 0) + 1 }), {} as any)
      },
      asqarLeads: {
        byIdCount: finalAsqarLeadsById.length,
        byNameCount: finalAsqarLeadsByName.length,
        statusBreakdown: finalAsqarLeadsByName.reduce((acc, l) => ({ ...acc, [l.status]: (acc[l.status] || 0) + 1 }), {} as any)
      },
      sevinchLeads: {
        byIdCount: finalSevinchLeadsById.length,
        byNameCount: finalSevinchLeadsByName.length,
        statusBreakdown: finalSevinchLeadsByName.reduce((acc, l) => ({ ...acc, [l.status]: (acc[l.status] || 0) + 1 }), {} as any),
        sampleLeads: finalSevinchLeadsById.slice(0, 10).map(l => ({ id: l.id, fullName: l.fullName, status: l.status, businessId: l.businessId }))
      }
    };

    fs.writeFileSync("./db_diagnostic.txt", JSON.stringify(diagnosticInfo, null, 2), "utf8");
    console.log("[MIGRATION SCRIPT] Diagnostic written to db_diagnostic.txt.");

  } catch (err: any) {
    console.error("[MIGRATION SCRIPT] CRITICAL RUNTIME ERROR:", err.message);
    process.exit(1);
  }
}

main().then(() => {
  console.log("[MIGRATION SCRIPT] Clean exit.");
  process.exit(0);
}).catch(err => {
  console.error("Migration error:", err);
  process.exit(1);
});
