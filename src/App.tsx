import React, { useState, useEffect, useRef } from "react";
import * as XLSX from "xlsx";
import { collection, query, orderBy, onSnapshot, limit, doc, updateDoc, getDoc, setDoc, deleteDoc } from "firebase/firestore";
import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import { db, auth, googleProvider } from "./lib/firebase";
import { 
  Send, 
  MessageCircle, 
  MoreVertical, 
  Search, 
  Bot, 
  Instagram, 
  Facebook,
  Users, 
  LayoutDashboard, 
  Filter, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Phone, 
  MapPin, 
  Calendar,
  MoreHorizontal,
  ChevronRight,
  LogOut,
  UserPlus,
  Trash2,
  X,
  ShieldCheck,
  UserCheck,
  Zap,
  TrendingUp,
  Target,
  BarChart3,
  Activity,
  GraduationCap,
  Globe,
  Banknote,
  FileText,
  School,
  Upload,
  PieChart as PieChartIcon,
  BellRing,
  Database,
  ArrowUpRight,
  Sparkles
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell, 
  PieChart, 
  Pie,
  AreaChart,
  Area,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { motion, AnimatePresence } from "motion/react";

type View = "dashboard" | "chats" | "leads" | "staff" | "privacy" | "won_leads" | "school_leads";

interface UserProfile {
  fullName: string;
  phone: string;
  age: string;
  address: string;
  role: string;
  businessId: string;
  isComplete: boolean;
}

interface Lead {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  age: string;
  direction?: string;
  certified?: string;
  status: "new" | "negotiating" | "won" | "lost" | "interview" | "dtm_followup" | "unanswered" | "9-sinflar" | "boshqa_yonalish" | "keraksiz";
  platform: "telegram" | "facebook_form" | "manual" | "facebook" | "webhook";
  source: string;
  comment?: string;
  operatorId?: string;
  operatorName?: string;
  businessId?: string;
  isSchool?: boolean;
  progress?: Record<string, boolean>; // Step ID -> Finished status
  createdAt: any;
  updatedAt: any;
}

interface Chat {
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  lastMessage: string;
  platform: "telegram";
  unreadCount?: number;
  leadId?: string;
  businessId?: string;
  updatedAt: any;
}

interface Message {
  id: string;
  text: string;
  sender: "admin" | "user";
  platform: string;
  chatId: string;
  timestamp: any;
}

interface Operator {
  id: string;
  name: string;
  phone: string;
  age: string;
  address: string;
  role: string;
  businessId: string;
  activeLeads: number;
  wonLeads: number;
}

const BUSINESSES = [
  { id: "shahrisabz", name: "SHXTT", color: "bg-indigo-600", themeClass: "bg-indigo-600", themeText: "text-indigo-600", themeRing: "focus:ring-indigo-100", themeHover: "hover:bg-indigo-700", themeActive: "bg-indigo-600", theme: "indigo" },
  { id: "smart_consulting", name: "Smart consulting", color: "bg-orange-600", themeClass: "bg-orange-600", themeText: "text-orange-600", themeRing: "focus:ring-orange-100", themeHover: "hover:bg-orange-700", themeActive: "bg-orange-600", theme: "orange" }
];

const statusLabels: Record<Lead["status"], { label: string; color: string; bg: string }> = {
  new: { label: "Yangi", color: "text-blue-600", bg: "bg-blue-50" },
  negotiating: { label: "Muzokara", color: "text-indigo-600", bg: "bg-indigo-50" },
  interview: { label: "Suxbatga yozildi", color: "text-amber-600", bg: "bg-amber-50" },
  dtm_followup: { label: "DTMdan so'ng qayta aloqa", color: "text-purple-600", bg: "bg-purple-50" },
  won: { label: "Qabul qilingan", color: "text-emerald-600", bg: "bg-emerald-50" },
  lost: { label: "Rad etilgan", color: "text-slate-600", bg: "bg-slate-100" },
  unanswered: { label: "Telni ko'tarmadi", color: "text-rose-600", bg: "bg-rose-50" },
  "9-sinflar": { label: "9-sinflar", color: "text-cyan-600", bg: "bg-cyan-50" },
  boshqa_yonalish: { label: "Boshqa yo'nalish", color: "text-pink-600", bg: "bg-pink-50" },
  keraksiz: { label: "Keraksiz", color: "text-red-600", bg: "bg-red-50" },
} as any;

const STATUS_CONFIG = statusLabels;

const PROGRESS_STEPS = [
  { id: "univ_shartnoma", label: "Shartnoma rasmiylashtirildi", category: "University" },
  { id: "univ_tarjima", label: "Hujjatlar tarjima qilindi", category: "University" },
  { id: "univ_ariza", label: "Universitetga ariza topshirildi", category: "University" },
  { id: "univ_offer", label: "Offer letter olindi", category: "University" },
  { id: "univ_admission", label: "Admission tasdiqlandi", category: "University" },
  { id: "visa_embassy", label: "Elchixona navbati olindi", category: "Visa" },
  { id: "visa_form", label: "Anketa to'ldirildi", category: "Visa" },
  { id: "visa_training", label: "Intervyu tayyorgarligi", category: "Visa" },
  { id: "visa_submission", label: "Hujjatlar topshirildi", category: "Visa" },
  { id: "visa_issued", label: "Viza olindi", category: "Visa" },
  { id: "fin_invoice", label: "Invoice qabul qilindi", category: "Finance" },
  { id: "fin_deposit", label: "Birinchi to'lov qilindi", category: "Finance" },
  { id: "fin_confirm", label: "To'lov tasdiqlandi", category: "Finance" },
  { id: "fin_full", label: "To'lovlar yakunlandi", category: "Finance" },
  { id: "fin_active", label: "Student statusi faol", category: "Finance" },
];

const formatUzbekDate = (date: Date) => {
  const months = [
    "Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun",
    "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"
  ];
  return `${date.getDate()}-${months[date.getMonth()]}`;
};

const calculateAge = (dobString: any) => {
  if (!dobString) return "";
  
  // Handle Firestore Timestamp if applicable
  let date: Date;
  if (dobString?.toDate) {
    date = dobString.toDate();
  } else {
    date = new Date(dobString);
  }

  if (isNaN(date.getTime())) return dobString.toString();
  
  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  const m = today.getMonth() - date.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < date.getDate())) {
    age--;
  }
  return age.toString();
};

export default function App() {
  const [activeBusinessId, setActiveBusinessId] = useState<string>("shahrisabz");
  const business = BUSINESSES.find(b => b.id === activeBusinessId) || BUSINESSES[0];
  const themeClass = business.themeClass;
  const themeText = business.themeText;
  const themeRing = business.themeRing;
  const themeHover = business.themeHover;
  const themeActive = business.themeActive;
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [activeDashboardTab, setActiveDashboardTab] = useState<'standard' | 'school'>('standard');
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [onboardingForm, setOnboardingForm] = useState({ fullName: "", phone: "", age: "", address: "", role: "", businessId: "shahrisabz" });
  
  const [chats, setChats] = useState<Chat[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [botStatus, setBotStatus] = useState<any>(null);
  const [showAddLead, setShowAddLead] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [editingOperator, setEditingOperator] = useState<Operator | null>(null);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({ email: "", fullName: "", phone: "", age: "", address: "", role: "operator", businessId: "shahrisabz" });
  const [leadToDelete, setLeadToDelete] = useState<string | null>(null);
  const [operatorFilter, setOperatorFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [chartRange, setChartRange] = useState<'week' | 'month' | 'all'>('week');
  const [showCommentModal, setShowCommentModal] = useState<Lead | null>(null);
  const [commentText, setCommentText] = useState("");
  const [showOperatorSelect, setShowOperatorSelect] = useState(false);
  const [showStatusSelectModal, setShowStatusSelectModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileSearchQuery, setProfileSearchQuery] = useState("");
  const [profileStatusFilter, setProfileStatusFilter] = useState("all");
  const [profileActiveTab, setProfileActiveTab] = useState<'info' | 'leads'>('leads');
  const [selectedProgressStudent, setSelectedProgressStudent] = useState<Lead | null>(null);
  const [tempProgress, setTempProgress] = useState<Record<string, boolean>>({});
  const [isSavingProgress, setIsSavingProgress] = useState(false);
  const [bulkLeads, setBulkLeads] = useState<any[]>([]);
  const [isBulkUploading, setIsBulkUploading] = useState(false);
  const [bulkUploadStatus, setBulkUploadStatus] = useState<{ total: number; done: number; error: string | null } | null>(null);
  const [showBulkUploadModal, setShowBulkUploadModal] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const [isTransferring, setIsTransferring] = useState(false);
  const [transferProgress, setTransferProgress] = useState<{ done: number; total: number } | null>(null);

  const [leadsPage, setLeadsPage] = useState(1);
  const [schoolLeadsPage, setSchoolLeadsPage] = useState(1);
  const [wonLeadsPage, setWonLeadsPage] = useState(1);
  const [followupStatusFilter, setFollowupStatusFilter] = useState<"all" | "unanswered" | "interview" | "negotiating">("all");
  const [followupSchoolStatusFilter, setFollowupSchoolStatusFilter] = useState<"all" | "unanswered" | "interview" | "negotiating">("all");
  const ITEMS_PER_PAGE = 50;

  useEffect(() => {
    setLeadsPage(1);
    setSchoolLeadsPage(1);
    setWonLeadsPage(1);
  }, [searchQuery, statusFilter, operatorFilter, activeBusinessId]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws);

      const parsedLeads = data.map((row: any) => {
        // Extract school info from various possible column names
        const schoolInfo = row.maktab || row.Maktab || row.school || row.School || row["Maktab raqami"] || "";
        
        return {
          fullName: row.fullName || row.name || row.Name || row["Ism Sharif"] || row["Full Name"] || row["F.I.SH"] || "",
          phone: row.phone || row.Phone || row["Telefon"] || row.tel || row["Nomer"] || "",
          address: row.address || row.Address || row["Manzil"] || "",
          age: row.age || row.Age || row["Yoshi"] || "",
          direction: row.direction || row.Direction || row["Yo'nalish"] || "",
          source: schoolInfo ? `Maktab: ${schoolInfo}` : "Maktablar Bulk Upload",
          status: "new",
          businessId: activeBusinessId,
          isSchool: true // Flag to distinguish these leads
        };
      }).filter((l: any) => l.fullName && l.phone);
      
      setBulkLeads(parsedLeads);
      setShowBulkUploadModal(true);
      setBulkUploadStatus(null);
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkImport = async () => {
    if (!bulkLeads.length) return;
    setIsBulkUploading(true);
    setBulkUploadStatus({ total: bulkLeads.length, done: 0, error: null });

    try {
      const token = await auth.currentUser?.getIdToken();
      // Batch into 100s
      const batchSize = 100;
      for (let i = 0; i < bulkLeads.length; i += batchSize) {
        const chunk = bulkLeads.slice(i, i + batchSize);
        const response = await fetch("/api/leads/bulk", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({ 
            leads: chunk,
            businessId: activeBusinessId,
            source: activeView === 'school_leads' ? "Maktablar Bulk Upload" : "Leadlar Bulk Upload"
          })
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "Yuklashda xatolik yuz berdi at index " + i);
        }
        setBulkUploadStatus(prev => prev ? { ...prev, done: i + chunk.length } : null);
      }
      
      setBulkUploadStatus(prev => prev ? { ...prev, done: bulkLeads.length } : null);
    } catch (err: any) {
      setBulkUploadStatus(prev => prev ? { ...prev, error: err.message } : null);
    } finally {
      setIsBulkUploading(false);
    }
  };

  const submitBulkLeads = handleBulkImport;
  const isUploadingBulk = isBulkUploading;

  const handleSaveProgress = async () => {
    if (!selectedProgressStudent) return;
    setIsSavingProgress(true);
    const leadId = selectedProgressStudent.id;

    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ progress: tempProgress }),
      });
      
      if (!res.ok) {
        const errData = await res.json();
        console.error("Save error:", errData);
      } else {
        setSelectedProgressStudent(null);
      }
    } catch (err) {
      console.error("Progress update error:", err);
    } finally {
      setIsSavingProgress(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // password is no longer required as we use Google Login exclusively
        body: JSON.stringify({ ...newStaffForm, password: Math.random().toString(36).slice(-10) }),
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Xodim qo'shib bo'lmadi");
      }
      alert("Xodim muvaffaqiyatli qo'shildi! Endi u o'zining google emaili orqali kirib profilini tasdiqlashi mumkin.");
      setShowAddStaff(false);
      setNewStaffForm({ email: "", fullName: "", phone: "", age: "", address: "", role: "operator", businessId: "shahrisabz" });
    } catch (err: any) {
      alert(`Xatolar: ${err.message}`);
    }
  };
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [newLead, setNewLead] = useState({ fullName: "", phone: "", address: "", age: "", direction: "", certified: "", operatorId: "", source: "Manual", businessId: "" });
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const allBusinessLeads = React.useMemo(() => {
    const list = leads.filter(l => (l.businessId || 'shahrisabz') === activeBusinessId);
    const isAdmin = userProfile?.role === 'admin' || user?.email === "timurpulatov29@gmail.com";
    
    if (isAdmin) {
      // Check if there are any standard followups for this admin-as-operator
      const standardFollowups = list.filter(l => {
        if (l.isSchool === true || String(l.isSchool) === "true") return false;
        if (l.operatorId !== user?.uid) return false;
        
        const leadTime = l.updatedAt?.toMillis?.() || l.createdAt?.toMillis?.() || l.updatedAt?.toDate?.()?.getTime() || l.createdAt?.toDate?.()?.getTime() || (l.updatedAt ? new Date(l.updatedAt).getTime() : 0) || (l.createdAt ? new Date(l.createdAt).getTime() : 0);
        if (!leadTime) return false;
        
        const now = new Date().getTime();
        const diffMs = now - leadTime;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (l.status === 'unanswered' && diffDays >= 1) return true;
        if (l.status === 'interview' && diffDays >= 5) return true;
        if (l.status === 'negotiating' && diffDays >= 3) return true;
        
        return false;
      });

      // Check if there are any school followups for this admin-as-operator
      const schoolFollowups = list.filter(l => {
        if (!(l.isSchool === true || String(l.isSchool) === "true")) return false;
        if (l.operatorId !== user?.uid) return false;
        
        const leadTime = l.updatedAt?.toMillis?.() || l.createdAt?.toMillis?.() || l.updatedAt?.toDate?.()?.getTime() || l.createdAt?.toDate?.()?.getTime() || (l.updatedAt ? new Date(l.updatedAt).getTime() : 0) || (l.createdAt ? new Date(l.createdAt).getTime() : 0);
        if (!leadTime) return false;
        
        const now = new Date().getTime();
        const diffMs = now - leadTime;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        
        if (l.status === 'unanswered' && diffDays >= 1) return true;
        if (l.status === 'interview' && diffDays >= 5) return true;
        if (l.status === 'negotiating' && diffDays >= 3) return true;
        
        return false;
      });

      const newList = [...list];

      if (standardFollowups.length === 0) {
        const testLead: Lead = {
          id: "test_recall_lead_1",
          fullName: "Aliyev Vali (Test Qayta Qo'ng'iroq-Kollej)",
          phone: "+998 90 123 45 67",
          status: "unanswered",
          address: "Toshkent shahri, Yunusobod tumani",
          operatorId: user?.uid || "admin_test",
          businessId: activeBusinessId,
          isSchool: false,
          createdAt: { 
            toMillis: () => Date.now() - (2 * 24 * 60 * 60 * 1000),
            toDate: () => new Date(Date.now() - (2 * 24 * 60 * 60 * 1000))
          } as any,
          updatedAt: { 
            toMillis: () => Date.now() - (2 * 24 * 60 * 60 * 1000),
            toDate: () => new Date(Date.now() - (2 * 24 * 60 * 60 * 1000))
          } as any,
          direction: "Hamshiralik",
          age: "18",
          comment: "Qayta qo'ng'iroq qilishni sinash uchun test lead formatida yaratilgan.",
          certified: "Tegishli",
          source: "Telegram Bot",
          isTest: true
        } as any;
        newList.unshift(testLead);
      }

      if (schoolFollowups.length === 0) {
        const testSchoolLead: Lead = {
          id: "test_school_recall_lead_1",
          fullName: "Karimov Sardor (Test Qayta Qo'ng'iroq-Maktab)",
          phone: "+998 91 765 43 21",
          status: "unanswered",
          address: "Shahrisabz shahri, Barkamol Avlod ko'chasi",
          operatorId: user?.uid || "admin_test",
          businessId: activeBusinessId,
          isSchool: true,
          createdAt: { 
            toMillis: () => Date.now() - (2 * 24 * 60 * 60 * 1000),
            toDate: () => new Date(Date.now() - (2 * 24 * 60 * 60 * 1000))
          } as any,
          updatedAt: { 
            toMillis: () => Date.now() - (2 * 24 * 60 * 60 * 1000),
            toDate: () => new Date(Date.now() - (2 * 24 * 60 * 60 * 1000))
          } as any,
          direction: "Feldsherlik",
          age: "16",
          comment: "Qayta qo'ng'iroq qilishni sinash uchun test maktab leadi formatida yaratilgan.",
          certified: "Tegishli",
          source: "Telegram Bot",
          isTest: true
        } as any;
        newList.unshift(testSchoolLead);
      }

      return newList;
    }
    
    return list;
  }, [leads, activeBusinessId, userProfile, user]);
  
  // Separate leads into standard and school (strictly checking isSchool boolean or string representation)
  const schoolLeads = allBusinessLeads.filter(l => 
    l.isSchool === true || 
    String(l.isSchool) === "true"
  );
  const standardLeads = allBusinessLeads.filter(l => 
    l.isSchool !== true && 
    String(l.isSchool) !== "true"
  );

  const businessFilteredLeads = standardLeads.filter(l => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      (l.fullName || "").toLowerCase().includes(query) || 
      (l.phone || "").toLowerCase().includes(query) || 
      (l.address || "").toLowerCase().includes(query) ||
      (l.comment || "").toLowerCase().includes(query);
    return matchesSearch;
  });

  const schoolFilteredLeads = schoolLeads.filter(l => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      (l.fullName || "").toLowerCase().includes(query) || 
      (l.phone || "").toLowerCase().includes(query) || 
      (l.address || "").toLowerCase().includes(query) ||
      (l.comment || "").toLowerCase().includes(query);
    return matchesSearch;
  });

  const activeDashboardLeads = activeDashboardTab === 'school' ? schoolLeads : standardLeads;

  const currentlyFilteredLeads = React.useMemo(() => {
    let daysLimit = 0;
    if (chartRange === 'week') {
      daysLimit = 7;
    } else if (chartRange === 'month') {
      daysLimit = 30;
    } else {
      return activeDashboardLeads;
    }
    
    const limitDate = new Date();
    limitDate.setDate(limitDate.getDate() - daysLimit);
    limitDate.setHours(0, 0, 0, 0);
    const limitTime = limitDate.getTime();
    
    const parseLeadDate = (lead: any) => {
      if (!lead.createdAt) return new Date();
      if (typeof lead.createdAt.toDate === 'function') return lead.createdAt.toDate();
      if (lead.createdAt.seconds !== undefined) return new Date(lead.createdAt.seconds * 1000);
      if (lead.createdAt._seconds !== undefined) return new Date(lead.createdAt._seconds * 1000);
      const d = new Date(lead.createdAt);
      return isNaN(d.getTime()) ? new Date() : d;
    };

    const filtered = activeDashboardLeads.filter(l => {
      const leadDate = parseLeadDate(l);
      return leadDate && leadDate.getTime() >= limitTime;
    });

    // Fallback: if the filtered range yields 0 leads but we actually have leads, 
    // fall back to showing all time stats so that charts and dashboards never appear broken or empty.
    if (filtered.length === 0 && activeDashboardLeads.length > 0) {
      return activeDashboardLeads;
    }
    return filtered;
  }, [activeDashboardLeads, chartRange]);

  const operatorFollowups = React.useMemo(() => {
    return standardLeads.filter(l => {
      if (l.operatorId !== user?.uid) return false;
      
      const leadTime = l.updatedAt?.toMillis?.() || l.createdAt?.toMillis?.() || l.updatedAt?.toDate?.()?.getTime() || l.createdAt?.toDate?.()?.getTime() || (l.updatedAt ? new Date(l.updatedAt).getTime() : 0) || (l.createdAt ? new Date(l.createdAt).getTime() : 0);
      if (!leadTime) return false;
      
      const now = new Date().getTime();
      const diffMs = now - leadTime;
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      
      if (l.status === 'unanswered' && diffDays >= 1) return true;
      if (l.status === 'interview' && diffDays >= 5) return true;
      if (l.status === 'negotiating' && diffDays >= 3) return true;
      
      return false;
    });
  }, [standardLeads, user?.uid]);

  const operatorSchoolFollowups = React.useMemo(() => {
    return schoolLeads.filter(l => {
      if (l.operatorId !== user?.uid) return false;
      
      const leadTime = l.updatedAt?.toMillis?.() || l.createdAt?.toMillis?.() || l.updatedAt?.toDate?.()?.getTime() || l.createdAt?.toDate?.()?.getTime() || (l.updatedAt ? new Date(l.updatedAt).getTime() : 0) || (l.createdAt ? new Date(l.createdAt).getTime() : 0);
      if (!leadTime) return false;
      
      const now = new Date().getTime();
      const diffMs = now - leadTime;
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      
      if (l.status === 'unanswered' && diffDays >= 1) return true;
      if (l.status === 'interview' && diffDays >= 5) return true;
      if (l.status === 'negotiating' && diffDays >= 3) return true;
      
      return false;
    });
  }, [schoolLeads, user?.uid]);

  const filteredOperatorFollowups = React.useMemo(() => {
    if (followupStatusFilter === "all") return operatorFollowups;
    return operatorFollowups.filter(l => l.status === followupStatusFilter);
  }, [operatorFollowups, followupStatusFilter]);

  const filteredOperatorSchoolFollowups = React.useMemo(() => {
    if (followupSchoolStatusFilter === "all") return operatorSchoolFollowups;
    return operatorSchoolFollowups.filter(l => l.status === followupSchoolStatusFilter);
  }, [operatorSchoolFollowups, followupSchoolStatusFilter]);

  const processedOperators: Operator[] = (Array.from(
    operators
      .filter(op => {
        // Operator isolation filter
        const name = (op.name || "").toLowerCase();
        const matchesBusiness = (op.businessId || 'shahrisabz') === activeBusinessId;
        const isNotAlfredo = !name.includes("alfredo");
        return matchesBusiness && isNotAlfredo;
      })
      .reduce((acc: Map<string, Operator>, current: Operator) => {
        const name = current.name.trim();
        const existing = acc.get(name);
        
        // Calculate true stats for this specific operator document ID from activeDashboardLeads
        const opLeads = activeDashboardLeads.filter(l => l.operatorId === current.id);
        const wonCount = opLeads.filter(l => l.status === 'won').length;
        const activeCount = opLeads.filter(l => l.status !== 'won' && l.status !== 'lost').length;

        if (existing) {
          acc.set(name, {
            ...current,
            activeLeads: (existing.activeLeads || 0) + activeCount,
            wonLeads: (existing.wonLeads || 0) + wonCount
          });
        } else {
          acc.set(name, {
            ...current,
            activeLeads: activeCount,
            wonLeads: wonCount
          });
        }
        return acc;
      }, new Map<string, Operator>())
      .values()
  ) as Operator[]).sort((a, b) => (b.wonLeads || 0) - (a.wonLeads || 0));

  const leadsForStatusCounts = businessFilteredLeads.filter(l => {
    if (!operatorFilter) return true;
    const selectedOp = processedOperators.find(op => op.id === operatorFilter);
    if (!selectedOp) return l.operatorId === operatorFilter;
    const sharingNameIds = operators
      .filter(o => o.name === selectedOp.name)
      .map(o => o.id);
    return sharingNameIds.includes(l.operatorId || '');
  });

  const filteredLeads = leadsForStatusCounts.filter(l => {
    // Status filter
    let passStatus = true;
    if (statusFilter) {
      passStatus = l.status === statusFilter;
    }

    return passStatus;
  }).sort((a, b) => {
    const timeA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
    const timeB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
    return timeB - timeA;
  });

  const schoolLeadsForStatusCounts = schoolFilteredLeads.filter(l => {
    if (!operatorFilter) return true;
    const selectedOp = processedOperators.find(op => op.id === operatorFilter);
    if (!selectedOp) return l.operatorId === operatorFilter;
    const sharingNameIds = operators
      .filter(o => o.name === selectedOp.name)
      .map(o => o.id);
    return sharingNameIds.includes(l.operatorId || '');
  });

  const schoolFilteredLeadsFinal = schoolLeadsForStatusCounts.filter(l => {
    let passStatus = true;
    if (statusFilter) {
      passStatus = l.status === statusFilter;
    }
    return passStatus;
  }).sort((a, b) => {
    const timeA = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
    const timeB = b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
    return timeB - timeA;
  });

  const totalLeadsPages = Math.ceil(filteredLeads.length / ITEMS_PER_PAGE) || 1;
  const paginatedLeads = filteredLeads.slice((leadsPage - 1) * ITEMS_PER_PAGE, leadsPage * ITEMS_PER_PAGE);

  const totalSchoolLeadsPages = Math.ceil(schoolFilteredLeadsFinal.length / ITEMS_PER_PAGE) || 1;
  const paginatedSchoolLeads = schoolFilteredLeadsFinal.slice((schoolLeadsPage - 1) * ITEMS_PER_PAGE, schoolLeadsPage * ITEMS_PER_PAGE);

  const wonLeadsList = businessFilteredLeads
    .filter(l => {
      if (l.status !== 'won') return false;
      if (!operatorFilter) return true;
      const selectedOp = processedOperators.find(op => op.id === operatorFilter);
      if (!selectedOp) return l.operatorId === operatorFilter;
      const sharingNameIds = operators.filter(o => o.name === selectedOp.name).map(o => o.id);
      return sharingNameIds.includes(l.operatorId || '');
    });
  const totalWonLeadsPages = Math.ceil(wonLeadsList.length / ITEMS_PER_PAGE) || 1;
  const paginatedWonLeads = wonLeadsList.slice((wonLeadsPage - 1) * ITEMS_PER_PAGE, wonLeadsPage * ITEMS_PER_PAGE);

  const renderPagination = (currentPage: number, totalPages: number, setPage: (page: number) => void) => {
    if (totalPages <= 1) return null;
    return (
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 bg-white border-t border-slate-100 rounded-b-2xl mt-4">
        <div className="text-slate-500 text-xs font-semibold">
          Jami <span className="text-slate-900 font-extrabold">{totalPages}</span> sahifadan <span className="text-slate-900 font-extrabold">{currentPage}</span>-sahifasi ko'rsatilmoqda
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => {
              setPage(Math.max(1, currentPage - 1));
              const el = document.getElementById("main-content-scroll");
              if (el) el.scrollTop = 0;
            }}
            disabled={currentPage === 1}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent transition-all cursor-pointer"
          >
            Oldingi
          </button>
          
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum = i + 1;
            if (totalPages > 5) {
              if (currentPage > 3) {
                pageNum = currentPage - 2 + i;
                if (pageNum + (4 - i) > totalPages) {
                  pageNum = totalPages - 4 + i;
                }
              }
            }
            return (
              <button
                key={pageNum}
                onClick={() => {
                  setPage(pageNum);
                  const el = document.getElementById("main-content-scroll");
                  if (el) el.scrollTop = 0;
                }}
                className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  currentPage === pageNum
                    ? `${themeClass} text-white`
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            onClick={() => {
              setPage(Math.min(totalPages, currentPage + 1));
              const el = document.getElementById("main-content-scroll");
              if (el) el.scrollTop = 0;
            }}
            disabled={currentPage === totalPages}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent transition-all cursor-pointer"
          >
            Keyingi
          </button>
        </div>
      </div>
    );
  };

  const isAdminEmail = user?.email === "timurpulatov29@gmail.com";
  const canSwitchBusiness = isAdminEmail || userProfile?.role === 'admin' || userProfile?.role === 'manager' || user?.email === "jabborovaasila636@gmail.com";

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const profileRef = doc(db, "users", u.uid);
        const snap = await getDoc(profileRef);
        if (snap.exists()) {
          const profile = snap.data() as UserProfile;
          setUserProfile(profile);
          if (profile.businessId) setActiveBusinessId(profile.businessId);
          if (!profile.isComplete) setShowOnboarding(true);
        } else {
          setShowOnboarding(true);
          setOnboardingForm(prev => ({ 
            ...prev, 
            fullName: u.displayName || "", 
            role: (u.email === "timurpulatov29@gmail.com") ? "admin" : "operator",
            businessId: "shahrisabz"
          }));
        }
      }
      setLoadingAuth(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handleGlobalClick = () => setOpenMenuId(null);
    window.addEventListener('click', handleGlobalClick);
    return () => window.removeEventListener('click', handleGlobalClick);
  }, []);

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error("Login bug:", err);
    }
  };

  const handleOnboardingSubmit = async () => {
    if (!user) return;
    try {
      const normalizedPhone = onboardingForm.phone.replace(/\D/g, '');
      const profile = { 
        ...onboardingForm, 
        phone: normalizedPhone.startsWith('998') ? normalizedPhone.substring(3) : normalizedPhone,
        isComplete: true 
      };
      await setDoc(doc(db, "users", user.uid), profile);
      setUserProfile(profile);
      setActiveBusinessId(profile.businessId);
      setShowOnboarding(false);
      
      // Also add as operator if they are an operator
      if (profile.role === 'operator' || profile.role === 'manager') {
        await setDoc(doc(db, "operators", user.uid), {
          name: profile.fullName,
          phone: profile.phone,
          age: profile.age,
          role: profile.role,
          businessId: profile.businessId,
          activeLeads: 0,
          wonLeads: 0,
          address: profile.address
        }, { merge: true });
      }
    } catch (err) {
      console.error("Profile save error:", err);
    }
  };

  const activeChat = chats.find(c => c.id === activeChatId);

  // Fetch bot status
  useEffect(() => {
    fetch("/api/bot-status")
      .then(async res => {
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          return res.json();
        }
        return null;
      })
      .then(data => {
        if (data) setBotStatus(data);
      })
      .catch(err => console.error("Bot status error:", err));
  }, []);

  // Fetch Operators
  useEffect(() => {
    const q = collection(db, "operators");
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ops = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Operator[];
      setOperators(ops);
    }, (error) => {
      console.error("Operators onSnapshot error:", error);
      if (error.message?.includes("Quota exceeded") || error.code === "resource-exhausted") {
        setDbError(error.message);
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch all chats
  useEffect(() => {
    const q = query(collection(db, "chats"), orderBy("updatedAt", "desc"), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Chat[];
      
      // Filter by platform AND businessId
      setChats(chatList.filter(c => 
        c.platform === "telegram" && 
        (c.businessId || "shahrisabz") === activeBusinessId
      ));
    }, (error) => {
      console.error("Chats onSnapshot error:", error);
      if (error.message?.includes("Quota exceeded") || error.code === "resource-exhausted") {
        setDbError(error.message);
      }
    });
    return () => unsubscribe();
  }, [activeBusinessId]);

  // Mark as read when opening chat
  useEffect(() => {
    if (activeChatId) {
      fetch(`/api/chats/${activeChatId}/read`, { method: "POST" });
    }
  }, [activeChatId]);

  const isInitialLoad = useRef(true);

  // Fetch all leads
  useEffect(() => {
    const q = query(collection(db, "leads"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const leadList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Lead[];

      // Sound notification for new leads
      if (!isInitialLoad.current) {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const audio = new Audio("https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3");
            audio.play().catch(err => console.log("Audio play blocked:", err));
          }
        });
      }

      setLeads(leadList);
      isInitialLoad.current = false;
    }, (error) => {
      console.error("Leads onSnapshot error:", error);
      if (error.message?.includes("Quota exceeded") || error.code === "resource-exhausted") {
        setDbError(error.message);
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch messages for active chat
  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, "chats", activeChatId, "messages"),
      orderBy("timestamp", "asc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];
      setMessages(msgList);
    }, (error) => {
      console.error("Messages onSnapshot error:", error);
      if (error.message?.includes("Quota exceeded") || error.code === "resource-exhausted") {
        setDbError(error.message);
      }
    });
    return () => unsubscribe();
  }, [activeChatId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Horizontal Scroll Helper (Alt + Middle Click / Alt + Wheel)
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.altKey) {
        const main = document.querySelector('main');
        if (main) {
          e.preventDefault();
          main.scrollLeft += e.deltaY;
        }
      }
    };

    let isPanning = false;
    let startX = 0;
    let scrollStartX = 0;

    const handleMouseDown = (e: MouseEvent) => {
      // Middle Mouse Button is button 1
      if (e.button === 1 && e.altKey) {
        const main = document.querySelector('main');
        if (main) {
          isPanning = true;
          startX = e.pageX;
          scrollStartX = main.scrollLeft;
          main.style.cursor = 'grabbing';
          main.style.userSelect = 'none';
          e.preventDefault();
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isPanning) return;
      const main = document.querySelector('main');
      if (main) {
        const x = e.pageX;
        const walk = (x - startX) * 1.5;
        main.scrollLeft = scrollStartX - walk;
      }
    };

    const handleMouseUp = () => {
      if (isPanning) {
        isPanning = false;
        const main = document.querySelector('main');
        if (main) {
          main.style.cursor = '';
          main.style.userSelect = '';
        }
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    
    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || !activeChatId || isSending || !activeChat) return;

    setIsSending(true);
    const textToSend = inputText;
    setInputText("");

    try {
      const response = await fetch("/api/send-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          chatId: activeChatId, 
          text: textToSend,
          platform: activeChat.platform
        }),
      });

      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Failed");
      }
    } catch (error: any) {
      console.error(error);
      alert(`Xabarni yuborib bo'lmadi: ${error.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const [isUpdating, setIsUpdating] = useState<string | null>(null);

  const updateLeadStatus = async (leadId: string, newStatus: Lead["status"]) => {
    setIsUpdating(leadId);
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!response.ok) {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const errData = await response.json();
          throw new Error(errData.error || "Statusni o'zgartirib bo'lmadi");
        } else {
          const text = await response.text();
          console.error("Non-JSON error response:", text);
          throw new Error(`Server xatosi (${response.status})`);
        }
      }
    } catch (err: any) {
      console.error("Status update error:", err);
      alert(`Xatolik: ${err.message}`);
    } finally {
      setIsUpdating(null);
    }
  };

  const updateLeadInfo = async (leadId: string, data: Partial<Lead>) => {
    setIsUpdating(leadId);
    try {
      // Clean up data to only send relevant fields
      const cleanData = {
        fullName: data.fullName,
        phone: data.phone,
        address: data.address,
        age: data.age,
        direction: data.direction,
        status: data.status,
        operatorId: data.operatorId,
        operatorName: data.operatorName,
        comment: data.comment,
        source: data.source
      };

      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(cleanData),
      });

      if (!response.ok) {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Ma'lumotlarni saqlab bo'lmadi");
        } else {
          const text = await response.text();
          console.error("Non-JSON error response:", text);
          throw new Error(`Server xatosi (${response.status})`);
        }
      }
    } catch (err: any) {
      console.error("Info update error:", err);
      alert(`Xatolik: ${err.message}`);
    } finally {
      setIsUpdating(null);
    }
  };


  const deleteLead = async (leadId: string) => {
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`/api/leads/${leadId}`, { 
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      if (!response.ok) {
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const errData = await response.json();
          throw new Error(errData.error || "O'chirishda xatolik");
        } else {
          const text = await response.text();
          console.error("Non-JSON error response:", text);
          throw new Error(`Server xatosi (${response.status})`);
        }
      }
      setLeadToDelete(null);
    } catch (err: any) {
      console.error("Delete error:", err);
      alert(`Xatolik: ${err.message}`);
    }
  };

  const handleBulkTransfer = async (transferrableLeads: Lead[], sevinchOp: Operator) => {
    if (!sevinchOp) {
      alert("Xato: Sevinch ismli operator topilmadi!");
      return;
    }
    if (!transferrableLeads || transferrableLeads.length === 0) {
      alert("Xato: O'tkaziladigan leadlar topilmadi!");
      return;
    }

    if (!window.confirm(`Haqiqatdan ham Dilnoza Khamrayevaning ${transferrableLeads.length} ta active leadlarini Sevinchga o'tkazmoqchimisiz? (won/lost statusidagilar o'zgarishsiz qoladi)`)) {
      return;
    }

    setIsTransferring(true);
    setTransferProgress({ done: 0, total: transferrableLeads.length });

    try {
      const token = await auth.currentUser?.getIdToken();
      for (let i = 0; i < transferrableLeads.length; i++) {
        const lead = transferrableLeads[i];
        
        const response = await fetch(`/api/leads/${lead.id}`, {
          method: "PATCH",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            operatorId: sevinchOp.id,
            operatorName: sevinchOp.name
          })
        });

        if (!response.ok) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errData = await response.json();
            throw new Error(errData.error || "O'tkazib bo'lmadi");
          } else {
            throw new Error(`Server xatosi (${response.status})`);
          }
        }
        
        setTransferProgress(p => p ? { ...p, done: i + 1 } : null);
      }
      alert("Barcha leadlar muvaffaqiyatli Sevinchga o'tkazildi!");
    } catch (err: any) {
      console.error("Transfer error:", err);
      alert(`O'tkazish davomida xatolik: ${err.message}`);
    } finally {
      setIsTransferring(false);
      setTransferProgress(null);
    }
  };

  useEffect(() => {
    if (window.location.pathname === '/privacy') {
      setActiveView('privacy');
    }
  }, []);

  useEffect(() => {
    if (activeBusinessId === 'shahrisabz' && activeView === 'won_leads') {
      setActiveView('dashboard');
    }
    if (activeBusinessId === 'smart_consulting' && activeView === 'school_leads') {
      setActiveView('dashboard');
    }
  }, [activeBusinessId, activeView]);

  if (activeView === 'privacy') {
    return (
      <div className="min-h-screen bg-white p-8 max-w-4xl mx-auto font-sans text-slate-800">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Bot className="text-white w-6 h-6" />
          </div>
          <span className="text-slate-900 font-black text-2xl tracking-tighter uppercase italic">T-<span className="text-indigo-600">CRM</span></span>
        </div>
        
        <h1 className="text-4xl font-black mb-8 tracking-tight">Maxfiylik Siyosati (Privacy Policy)</h1>
        
        <div className="space-y-6 leading-relaxed">
          <section>
            <h2 className="text-xl font-bold mb-3 text-slate-900">1. Ma’lumotlar yig’ilishi</h2>
            <p>Bizning ilovamiz ("T-CRM") foydalanuvchilarning ism-familiyasi, telefon raqami va manzili kabi ma'lumotlarni yig'adi. Ushbu ma'lumotlar faqat foydalanuvchini ro'yxatdan o'tkazish va xizmat ko'rsatish sifatini oshirish maqsadida ishlatiladi.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-slate-900">2. Ma’lumotlardan foydalanish</h2>
            <p>Yig'ilgan ma'lumotlar quyidagi maqsadlarda foydalaniladi:</p>
            <ul className="list-disc ml-6 mt-2 space-y-1">
              <li>Mijozlar bilan aloqaga chiqish;</li>
              <li>Xizmatlarni taqdim etish va boshqarish;</li>
              <li>Foydalanuvchi tajribasini shaxsiylashtirish.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-slate-900">3. Ma’lumotlarni himoya qilish</h2>
            <p>Biz sizning shaxsiy ma'lumotlaringizni ruxsatsiz kirishdan, o'zgartirishdan yoki yo'q qilishdan himoya qilish uchun barcha zarur texnik va tashkiliy xavfsizlik choralarini ko'ramiz.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-slate-900">4. Uchinchi tomonlar</h2>
            <p>Biz sizning shaxsiy ma'lumotlaringizni uchinchi tomonlarga sotmaymiz yoki ijaraga bermaymiz. Ma'lumotlar faqat qonun talab qilgan hollarda davlat organlariga taqdim etilishi mumkin.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold mb-3 text-slate-900">Oxirgi yangilanish</h2>
            <p className="text-slate-500 italic">29-Aprel, 2026-yil</p>
          </section>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-100">
          <button 
            onClick={() => {
              if (user) setActiveView('dashboard');
              else window.location.href = '/';
            }}
            className="bg-indigo-600 text-white px-8 py-3 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            Asosiy sahifaga qaytish
          </button>
        </div>
      </div>
    );
  }

  if (loadingAuth) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-900">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-900 p-6">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white p-10 rounded-[3rem] shadow-2xl max-w-sm w-full text-center">
          <div className="w-20 h-20 bg-indigo-500 rounded-3xl mx-auto mb-8 flex items-center justify-center shadow-2xl shadow-indigo-500/30 rotate-3">
            <Bot className="text-white w-10 h-10 -rotate-3" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 mb-2 tracking-tight">CRM Tizimi</h1>
          <p className="text-slate-400 mb-10 text-sm font-medium">Boshqaruv paneliga xush kelibsiz</p>
          
          <div className="space-y-4">
            <button 
              onClick={handleGoogleLogin}
              className="w-full bg-slate-900 text-white py-5 rounded-2xl font-bold flex items-center justify-center gap-3 hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 active:scale-95"
            >
              <img src="https://www.google.com/favicon.ico" className="w-6 h-6" alt="G" />
              Google orqali kirish
            </button>
            <button 
              onClick={() => setActiveView('privacy')}
              className="text-[10px] text-slate-500 font-bold uppercase tracking-widest hover:text-indigo-400 transition-colors"
            >
              Maxfiylik Siyosati
            </button>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed px-4">
              Xavfsizlikni ta'minlash uchun faqat Google orqali kirish ruxsat etilgan.
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#f8fafc] text-slate-900 overflow-hidden font-sans">
      {/* Onboarding Modal */}
      <AnimatePresence>
        {showOnboarding && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-[2rem] p-10 max-w-md w-full shadow-2xl">
              <h2 className="text-2xl font-black mb-2">Xush kelibsiz!</h2>
              <p className="text-slate-500 mb-8 text-sm">Davom etishdan avval ma'lumotlaringizni to'ldiring.</p>
              
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">To'liq ismingiz</label>
                  <input value={onboardingForm.fullName} onChange={e => setOnboardingForm(f => ({...f, fullName: e.target.value}))} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Telefon raqam</label>
                  <input value={onboardingForm.phone} onChange={e => setOnboardingForm(f => ({...f, phone: e.target.value}))} placeholder="+998..." className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Yoshingiz</label>
                  <input type="number" value={onboardingForm.age} onChange={e => setOnboardingForm(f => ({...f, age: e.target.value}))} placeholder="Masalan: 20" className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Manzilingiz</label>
                  <input value={onboardingForm.address} onChange={e => setOnboardingForm(f => ({...f, address: e.target.value}))} placeholder="Shahar, tuman, ko'cha..." className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Biznes</label>
                  <select 
                    value={onboardingForm.businessId} 
                    onChange={e => setOnboardingForm(f => ({...f, businessId: e.target.value}))} 
                    className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100 appearance-none"
                  >
                    {BUSINESSES.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Lavozim</label>
                  <select 
                    value={onboardingForm.role} 
                    onChange={e => setOnboardingForm(f => ({...f, role: e.target.value}))} 
                    className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100 appearance-none"
                  >
                    <option value="">Tanlang...</option>
                    {isAdminEmail && <option value="admin">Administrator</option>}
                    <option value="operator">Operator</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
              </div>

              <button 
                 disabled={!onboardingForm.role || !onboardingForm.fullName}
                onClick={handleOnboardingSubmit}
                className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold mt-10 hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-600/20 active:scale-95 disabled:opacity-50"
              >
                Saqlash va Boshlash
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showAddStaff && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-[2rem] p-10 max-w-md w-full shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button 
                onClick={() => setShowAddStaff(false)}
                className="absolute right-8 top-8 p-2 hover:bg-slate-100 rounded-full transition-colors"
              >
                <XCircle className="w-5 h-5 text-slate-400" />
              </button>
              <h2 className="text-2xl font-black mb-1">Yangi Xodim Qo'shish</h2>
              <p className="text-slate-500 mb-8 text-sm">Xodim uchun login va parol yarating.</p>
              
              <form onSubmit={handleCreateStaff} className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Google Email</label>
                  <input type="email" required value={newStaffForm.email} onChange={e => setNewStaffForm({...newStaffForm, email: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" placeholder="user@gmail.com" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">To'liq ism</label>
                  <input required value={newStaffForm.fullName} onChange={e => setNewStaffForm({...newStaffForm, fullName: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Telefon</label>
                    <input value={newStaffForm.phone} onChange={e => setNewStaffForm({...newStaffForm, phone: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Yoshi</label>
                    <input type="number" value={newStaffForm.age} onChange={e => setNewStaffForm({...newStaffForm, age: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" placeholder="25" />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Manzil</label>
                  <input value={newStaffForm.address} onChange={e => setNewStaffForm({...newStaffForm, address: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Biznes</label>
                  <select value={newStaffForm.businessId} onChange={e => setNewStaffForm({...newStaffForm, businessId: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100">
                    {BUSINESSES.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Lavozim</label>
                  <select value={newStaffForm.role} onChange={e => setNewStaffForm({...newStaffForm, role: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100">
                     <option value="operator">Operator</option>
                     <option value="manager">Manager</option>
                  </select>
                </div>
                <button 
                  type="submit"
                  className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold mt-4 hover:bg-black transition-all active:scale-95"
                >
                  Xodimni yaratish
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingOperator && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-[2rem] p-10 max-w-md w-full shadow-2xl relative">
              <button 
                onClick={() => setEditingOperator(null)}
                className="absolute right-8 top-8 p-2 hover:bg-slate-100 rounded-full transition-colors"
              >
                <XCircle className="w-5 h-5 text-slate-400" />
              </button>
              <h2 className="text-2xl font-black mb-1">Xodim Ma'lumotlari</h2>
              <p className="text-slate-500 mb-8 text-sm">Xodim shaxsiy ma'lumotlarini tahrirlash.</p>
              
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">To'liq ism</label>
                  <input value={editingOperator.name} onChange={e => setEditingOperator({...editingOperator, name: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Telefon</label>
                  <input value={editingOperator.phone} onChange={e => setEditingOperator({...editingOperator, phone: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Yoshi</label>
                  <input type="number" value={editingOperator.age} onChange={e => setEditingOperator({...editingOperator, age: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Manzil</label>
                  <input value={editingOperator.address} onChange={e => setEditingOperator({...editingOperator, address: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Lavozim</label>
                  <select value={editingOperator.role} onChange={e => setEditingOperator({...editingOperator, role: e.target.value})} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3.5 text-sm outline-none focus:ring-2 focus:ring-indigo-100">
                     <option value="operator">Operator</option>
                     <option value="manager">Manager</option>
                     {(isAdminEmail || editingOperator.role === 'admin') && <option value="admin">Administrator</option>}
                  </select>
                </div>
              </div>

              <button 
                onClick={async () => {
                  if (!editingOperator) return;
                  await setDoc(doc(db, "operators", editingOperator.id), editingOperator);
                  setEditingOperator(null);
                }}
                className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold mt-8 hover:bg-black transition-all active:scale-95"
              >
                Saqlash
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showProfileModal && (() => {
          // Calculate individual operator leads
          const myLeads = leads.filter(l => l.operatorId === user?.uid);
          
          // Filter leads based on profileSearchQuery and profileStatusFilter
          const pageFilteredLeads = myLeads.filter(l => {
            const matchesSearch = (l.fullName || "").toLowerCase().includes(profileSearchQuery.toLowerCase()) ||
                                  (l.phone || "").toLowerCase().includes(profileSearchQuery.toLowerCase());
            const matchesStatus = profileStatusFilter === "all" || l.status === profileStatusFilter;
            return matchesSearch && matchesStatus;
          });

          // Counts for status
          const totalCount = myLeads.length;
          const negotiatingCount = myLeads.filter(l => l.status === 'negotiating').length;
          const unansweredCount = myLeads.filter(l => l.status === 'unanswered').length;
          const interviewCount = myLeads.filter(l => l.status === 'interview').length;
          const wonCount = myLeads.filter(l => l.status === 'won').length;
          
          return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[110] flex items-center justify-center p-4">
              <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white rounded-[2rem] p-8 max-w-4xl w-full shadow-2xl relative flex flex-col md:flex-row gap-8 max-h-[90vh] overflow-hidden">
                <button 
                  onClick={() => setShowProfileModal(false)}
                  className="absolute right-6 top-6 p-2 hover:bg-slate-100 rounded-full transition-colors z-10"
                >
                  <XCircle className="w-5 h-5 text-slate-400" />
                </button>

                {/* Left Panel: Profile Info and Tabs */}
                <div className="w-full md:w-1/3 shrink-0 flex flex-col border-r border-slate-100 pr-0 md:pr-8">
                  <div className="mb-6">
                    <h2 className="text-2xl font-black mb-1">Mening Profilim</h2>
                    <p className="text-slate-500 text-sm">Shaxsiy sozlamalar va o'tkazilgan leadlar.</p>
                  </div>

                  {/* Tab Selectors */}
                  <div className="flex bg-slate-100 p-1 rounded-xl mb-6 shrink-0">
                    <button 
                      onClick={() => setProfileActiveTab('leads')}
                      className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${profileActiveTab === 'leads' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-950'}`}
                    >
                      Mening Leadlarim ({totalCount})
                    </button>
                    <button 
                      onClick={() => setProfileActiveTab('info')}
                      className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${profileActiveTab === 'info' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-950'}`}
                    >
                      Ma'lumotlar
                    </button>
                  </div>

                  {profileActiveTab === 'info' ? (
                    <div className="space-y-4 overflow-y-auto pr-1">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">To'liq ism</label>
                        <input value={userProfile?.fullName || ""} onChange={e => setUserProfile(p => p ? ({...p, fullName: e.target.value}) : null)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Telefon</label>
                        <input value={userProfile?.phone || ""} onChange={e => setUserProfile(p => p ? ({...p, phone: e.target.value}) : null)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Yoshingiz</label>
                        <input type="number" value={userProfile?.age || ""} onChange={e => setUserProfile(p => p ? ({...p, age: e.target.value}) : null)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold uppercase text-slate-400 mb-1 block ml-1">Manzil</label>
                        <input value={userProfile?.address || ""} onChange={e => setUserProfile(p => p ? ({...p, address: e.target.value}) : null)} className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-indigo-100" />
                      </div>
                      
                      <button 
                        onClick={async () => {
                          if(!user || !userProfile) return;
                          await setDoc(doc(db, "users", user.uid), userProfile);
                          
                          // Also update in operator table if operator document exists
                          await setDoc(doc(db, "operators", user.uid), {
                            name: userProfile.fullName,
                            phone: userProfile.phone,
                            age: userProfile.age,
                            address: userProfile.address
                          }, { merge: true });
                          
                          alert("Ma'lumotlar muvaffaqiyatli saqlandi!");
                        }}
                        className="w-full bg-slate-900 text-white py-3.5 rounded-xl font-bold mt-4 hover:bg-black transition-all active:scale-95"
                      >
                        O'zgarishlarni saqlash
                      </button>
                    </div>
                  ) : (
                    // Short Quick Stats when leads tab is active
                    <div className="space-y-4">
                      <div className="bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100/50">
                        <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider block mb-1">Foydalanuvchi Roli</span>
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-indigo-600" />
                          <span className="text-sm font-black text-indigo-900 capitalize">{userProfile?.role || 'Operator'}</span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-3 text-slate-700">
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block leading-none mb-1">Muzokarada</span>
                          <span className="text-base font-black text-slate-800">{negotiatingCount} ta</span>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block leading-none mb-1">Javobsiz</span>
                          <span className="text-base font-black text-slate-800">{unansweredCount} ta</span>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block leading-none mb-1">Suhbatda</span>
                          <span className="text-base font-black text-slate-800">{interviewCount} ta</span>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-emerald-600">
                          <span className="text-[9px] font-bold text-slate-400 uppercase block leading-none mb-1">Talaba (Won)</span>
                          <span className="text-base font-black text-emerald-600">{wonCount} ta</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Panel: Scrollable Leads List with Search and Filters */}
                <div className="flex-1 flex flex-col min-w-0 max-h-[80vh]">
                  {/* Search and Filters */}
                  <div className="flex flex-col sm:flex-row gap-3 mb-4 shrink-0">
                    <div className="flex-1 relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                      <input 
                        type="text" 
                        value={profileSearchQuery}
                        onChange={e => setProfileSearchQuery(e.target.value)}
                        placeholder="Lead ismi yoki telefon..." 
                        className="w-full bg-slate-50 border border-slate-200/50 rounded-xl pl-9 pr-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>
                    
                    <select 
                      value={profileStatusFilter}
                      onChange={e => setProfileStatusFilter(e.target.value)}
                      className="bg-slate-50 border border-slate-200/50 rounded-xl px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-100 text-slate-600"
                    >
                      <option value="all">Barcha Statuslar ({totalCount})</option>
                      {Object.entries(statusLabels).map(([key, info]) => (
                        <option key={key} value={key}>{(info as any).label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Leads List Container */}
                  <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-thin">
                    {pageFilteredLeads.length > 0 ? (
                      pageFilteredLeads.map(lead => {
                        const isTransferred = lead.isTransferred || !!lead.transferredFrom;
                        
                        return (
                          <div key={lead.id} className="bg-slate-50 hover:bg-slate-100/70 p-4 rounded-xl border border-slate-200/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-sm text-slate-800 truncate">{lead.fullName || "Ismsiz"}</span>
                                
                                {isTransferred && (
                                  <span className="bg-amber-100 text-amber-700 text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full border border-amber-200 flex items-center gap-1 shrink-0">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    Ko'chirilgan ({lead.transferredFrom || "Dilnoza"})
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5 flex-wrap">
                                <span>Telfon: <b className="text-slate-600">{lead.phone}</b></span>
                                {lead.direction && <span className="text-slate-300">•</span>}
                                {lead.direction && <span className="text-indigo-500 font-semibold">{lead.direction}</span>}
                              </p>
                              {lead.comment && (
                                <p className="text-[10px] text-slate-500 italic bg-amber-50/50 p-2 rounded-lg border border-amber-100/50 mt-1 max-w-lg truncate">
                                  <b>Izoh:</b> {lead.comment}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                              {/* Direct call button */}
                              <a 
                                href={`tel:${lead.phone}`} 
                                className="p-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg border border-emerald-100/50 transition-colors flex items-center justify-center"
                                title="Telefon qilish"
                              >
                                <Phone className="w-3.5 h-3.5" />
                              </a>
                              
                              {/* Direct update status selection */}
                              <select
                                value={lead.status}
                                onChange={async (e) => {
                                  await updateLeadInfo(lead.id, { status: e.target.value as any });
                                }}
                                className="bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold outline-none text-slate-700 cursor-pointer focus:ring-1 focus:ring-indigo-100"
                              >
                                {Object.entries(statusLabels).map(([key, item]) => (
                                  <option key={key} value={key}>{(item as any).label}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex flex-col items-center justify-center py-16 text-slate-400 grayscale opacity-55">
                        <Users className="w-12 h-12 mb-3 text-slate-300" />
                        <p className="text-xs font-bold uppercase tracking-wider">Hozircha mos keladigan leadlar yo'q</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
      {/* Deletion Confirmation Modal */}
      <AnimatePresence>
        {leadToDelete && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl text-center">
              <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-black mb-2">Ishonchingiz komilmi?</h3>
              <p className="text-slate-500 text-sm mb-8">Ushbu lead butunlay o'chirib tashlanadi va buni qaytarib bo'lmaydi.</p>
              <div className="flex gap-3">
                <button onClick={() => setLeadToDelete(null)} className="flex-1 py-3 text-sm font-bold text-slate-400 hover:bg-slate-50 rounded-xl transition-all">Bekor qilish</button>
                <button onClick={() => deleteLead(leadToDelete)} className="flex-1 py-3 bg-red-500 text-white text-sm font-bold rounded-xl hover:bg-red-600 transition-all shadow-lg shadow-red-200">Ha, o'chirish</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCommentModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl">
              <h3 className="text-xl font-black mb-1">Leadga izoh qoldirish</h3>
              <p className="text-slate-400 text-[10px] uppercase font-black tracking-widest mb-6">{showCommentModal.fullName}</p>
              
              <textarea 
                value={commentText} 
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Bu yerga lead haqida qisqacha ma'lumot yoki qo'ng'iroq natijasini yozing..."
                className="w-full h-32 bg-slate-50 border-none rounded-2xl p-4 text-sm outline-none focus:ring-2 focus:ring-amber-200 transition-all resize-none mb-6"
              />

              <div className="flex gap-3">
                <button onClick={() => setShowCommentModal(null)} className="flex-1 py-3 text-sm font-bold text-slate-400 hover:bg-slate-50 rounded-xl transition-all">Bekor qilish</button>
                <button 
                  onClick={async () => {
                    await updateLeadInfo(showCommentModal.id, { comment: commentText });
                    setShowCommentModal(null);
                  }} 
                  className="flex-1 py-3 bg-amber-500 text-white text-sm font-bold rounded-xl hover:bg-amber-600 transition-all shadow-lg shadow-amber-200"
                >
                  Saqlash
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showOperatorSelect && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-black">Operator bo'yicha filter</h3>
                <button onClick={() => setShowOperatorSelect(false)}><XCircle className="w-5 h-5 text-slate-300" /></button>
              </div>
              
              <div className="space-y-2 max-h-80 overflow-y-auto pr-2">
                <button 
                  onClick={() => { setOperatorFilter(null); setShowOperatorSelect(false); }}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all border ${!operatorFilter ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-transparent hover:bg-slate-100'}`}
                >
                  Barchasi
                </button>
                {processedOperators.map(op => (
                  <button 
                    key={op.id}
                    onClick={() => { setOperatorFilter(op.id); setShowOperatorSelect(false); }}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all border ${operatorFilter === op.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-transparent hover:bg-slate-100'}`}
                  >
                    {op.name}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showStatusSelectModal && (() => {
          const isSchoolView = activeView === 'school_leads';
          const countsArray = isSchoolView ? schoolLeadsForStatusCounts : leadsForStatusCounts;
          return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4">
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-black">Status bo'yicha filter</h3>
                  <button onClick={() => setShowStatusSelectModal(false)}><XCircle className="w-5 h-5 text-slate-300" /></button>
                </div>
                
                <div className="space-y-2 max-h-80 overflow-y-auto pr-2">
                  <button 
                    onClick={() => { setStatusFilter(null); setShowStatusSelectModal(false); }}
                    className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all border ${!statusFilter ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-transparent hover:bg-slate-100'}`}
                  >
                    <div className="flex items-center justify-between">
                      <span>Barchasi</span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] ${!statusFilter ? 'bg-white/20' : 'bg-slate-200'}`}>
                        {countsArray.length}
                      </span>
                    </div>
                  </button>
                  {Object.entries(statusLabels)
                    .filter(([key]) => isSchoolView || key !== "9-sinflar")
                    .map(([key, info]) => {
                      const count = countsArray.filter(l => l.status === key).length;
                      return (
                        <button 
                          key={key}
                          onClick={() => { setStatusFilter(key); setShowStatusSelectModal(false); }}
                          className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-all border ${statusFilter === key ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-transparent hover:bg-slate-100'}`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`w-2 h-2 rounded-full ${info.color.replace('text-', 'bg-')}`} />
                              {(info as any).label}
                            </div>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] ${statusFilter === key ? 'bg-white/20' : 'bg-slate-200'}`}>
                              {count}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      <nav className="w-20 lg:w-64 bg-slate-900 flex flex-col shrink-0">
        <div className="p-6 mb-6">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 ${business.color} rounded-xl flex items-center justify-center shadow-lg shadow-black/20`}>
                <Bot className="text-white w-6 h-6" />
              </div>
              <div className="hidden lg:block overflow-hidden">
                <span className="text-white font-black text-xl tracking-tighter uppercase italic leading-none block">T-<span className={business.theme === 'orange' ? 'text-orange-400' : 'text-indigo-400'}>CRM</span></span>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mt-1 truncate">
                  {business.name}
                </p>
              </div>
            </div>

            {/* Admin Business Switcher */}
            {canSwitchBusiness && (
              <div className="hidden lg:flex bg-slate-800 p-1 rounded-xl">
                {BUSINESSES.map(b => (
                  <button
                    key={b.id}
                    onClick={() => setActiveBusinessId(b.id)}
                    className={`flex-1 text-[9px] font-black uppercase tracking-wider py-2 rounded-lg transition-all ${activeBusinessId === b.id ? 'bg-white text-slate-900 shadow-md' : 'text-slate-400 hover:text-white'}`}
                  >
                    {b.id === 'shahrisabz' ? 'SHXTT' : 'Smart'}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 px-3 space-y-1">
          <NavItem 
            active={activeView === 'dashboard'} 
            onClick={() => setActiveView('dashboard')}
            icon={<LayoutDashboard className="w-5 h-5" />}
            label="Dashboard"
            activeColor={themeClass}
          />
          <NavItem 
            active={activeView === 'chats'} 
            onClick={() => setActiveView('chats')}
            icon={<MessageCircle className="w-5 h-5" />}
            label="Chatlar"
            badge={chats.reduce((acc, c) => acc + (c.unreadCount || 0), 0) || undefined}
            activeColor={themeClass}
          />
          <NavItem 
            active={activeView === 'leads'} 
            onClick={() => setActiveView('leads')}
            icon={<Users className="w-5 h-5" />}
            label="Leadlar"
            badge={businessFilteredLeads.length > 0 ? businessFilteredLeads.length : undefined}
            activeColor={themeClass}
          />
          {activeBusinessId === 'shahrisabz' && (
            <NavItem 
              active={activeView === 'school_leads'} 
              onClick={() => setActiveView('school_leads')}
              icon={<Database className="w-5 h-5" />}
              label="Leadlar (Maktablar)"
              badge={schoolFilteredLeads.length > 0 ? schoolFilteredLeads.length : undefined}
              activeColor={themeClass}
            />
          )}
          {activeBusinessId === 'smart_consulting' && (
            <NavItem 
              active={activeView === 'won_leads'} 
              onClick={() => setActiveView('won_leads')}
              icon={<CheckCircle2 className="w-5 h-5" />}
              label="Jarayonlar"
              badge={businessFilteredLeads.filter(l => l.status === 'won').length || undefined}
              activeColor={themeClass}
            />
          )}
          <NavItem 
            active={activeView === 'staff'} 
            onClick={() => setActiveView('staff')}
            icon={<ShieldCheck className="w-5 h-5" />}
            label="Xodimlar"
            activeColor={themeClass}
          />
        </div>

        <div className="p-4 border-t border-slate-800">
          <div className="flex flex-col gap-2">
             <div className="flex items-center gap-2">
               <div onClick={() => setShowProfileModal(true)} className="flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-800/50 transition-all cursor-pointer group border border-transparent hover:border-slate-700">
                  <UserCheck className="w-4 h-4 text-slate-500 group-hover:text-white" />
                  <span className="hidden lg:block text-[10px] font-bold text-slate-500 group-hover:text-white uppercase tracking-widest truncate">{userProfile?.fullName.split(' ')[0] || "Profil"}</span>
               </div>
               <div onClick={() => signOut(auth)} className="p-2.5 rounded-xl hover:bg-red-500/10 transition-all cursor-pointer group" title="Chiqish">
                  <LogOut className="w-4 h-4 text-red-500/40 group-hover:text-red-500" />
               </div>
             </div>

            <div className="flex items-center gap-2 mt-1 px-3 opacity-30">
              <div className={`w-1 h-1 rounded-full ${botStatus?.username ? "bg-emerald-500" : "bg-slate-500"}`}></div>
              <span className="hidden lg:block text-[8px] text-slate-400 font-bold uppercase truncate tracking-tight">TG Bot: {botStatus?.username || "OFF"}</span>
            </div>
            <div className="mt-2 px-3 flex items-center justify-between">
              <span className="text-[8px] text-slate-500 font-black uppercase tracking-widest opacity-20">T-CRM Engine</span>
              <span className="text-[8px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded font-bold">v1.96.0</span>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-x-auto overflow-y-hidden bg-slate-50 relative">
        {dbError && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex items-center justify-between text-amber-800 text-xs font-semibold gap-2 z-[150] shadow-sm shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-amber-500 font-bold text-base">⚠️</span>
              <span>
                <b>Tizim xatosi (Quota limit va yuklama):</b> Firestore bazasi kunlik so'rovlar limitiga yetdi (Quota limit exceeded). Tizim vaqtincha faqat ko'rish rejimida ishlashi yoki to'xtab qolishi mumkin. Iltimos, keyinroq urinib ko'ring.
              </span>
            </div>
            <a 
              href="https://console.firebase.google.com/project/gen-lang-client-0963747192/firestore/databases/ai-studio-1459c067-9287-4636-89f0-18376d0543f2/data?openUpgradeDialog=true" 
              target="_blank" 
              rel="noreferrer"
              className="px-3 py-1 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors text-[10px] font-bold uppercase tracking-wider shrink-0"
            >
              Ma'lumotlar omborini yangilash
            </a>
          </div>
        )}
        <AnimatePresence mode="wait">
          {activeView === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="p-8 h-full overflow-y-auto"
            >
              <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                    {activeDashboardTab === 'school' ? "Maktablar Dashboard" : "T-CRM Dashboard"}
                  </h1>
                  <p className="text-slate-500 mt-1">Sotuvlar va leadlar ko'rsatkichi tahlili.</p>
                </div>
                <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
                   <div className="flex flex-col px-3 border-r border-slate-100">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Konversiya</span>
                      <span className="text-sm font-black text-emerald-600">
                        {activeDashboardLeads.length > 0 ? ((activeDashboardLeads.filter(l => l.status === 'won').length / activeDashboardLeads.length) * 100).toFixed(1) : 0}%
                      </span>
                   </div>
                   <div className="flex flex-col px-3">
                      <span className="text-[10px] font-black text-slate-400 uppercase">Bugungi Leadlar</span>
                      <span className="text-sm font-black text-blue-600">
                         {activeDashboardLeads.filter(l => {
                           const today = new Date();
                           const leadDate = l.createdAt?.toDate ? l.createdAt.toDate() : new Date(l.createdAt);
                           return leadDate && leadDate.toDateString() === today.toDateString();
                         }).length}
                      </span>
                   </div>
                </div>
              </header>

              {/* Dashboard Domain Switcher */}
              <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 w-fit gap-1 mb-8 shadow-inner">
                <button
                  onClick={() => setActiveDashboardTab('standard')}
                  className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                    activeDashboardTab === 'standard'
                      ? `${themeClass} text-white shadow-md`
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  Asosiy Dashboard
                </button>
                <button
                  onClick={() => setActiveDashboardTab('school')}
                  className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                    activeDashboardTab === 'school'
                      ? `${themeClass} text-white shadow-md`
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <School className="w-4 h-4" />
                  Maktablar Dashboard
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                <StatsCard 
                  title={activeDashboardTab === 'school' ? "Maktab Leadlari" : "Hammasi"} 
                  value={activeDashboardLeads.length} 
                  color="bg-slate-900" 
                  icon={<Users className="w-5 h-5 text-white" />}
                  trend="Hamma vaqt"
                />
                <StatsCard 
                  title="Yangi" 
                  value={activeDashboardLeads.filter(l => l.status === 'new').length} 
                  color="bg-blue-600" 
                  icon={<Zap className="w-5 h-5 text-white" />}
                  trend="Hamma vaqt"
                />
                <StatsCard 
                  title="Suxbatga yozildi" 
                  value={activeDashboardLeads.filter(l => l.status === 'negotiating' || l.status === 'interview').length} 
                  color="bg-amber-500" 
                  icon={<Calendar className="w-5 h-5 text-white" />}
                  trend="Hamma vaqt"
                />
                <StatsCard 
                  title="Qabul / Rad" 
                  value={`${activeDashboardLeads.filter(l => l.status === 'won').length} / ${activeDashboardLeads.filter(l => l.status === 'lost').length}`} 
                  color="bg-slate-700" 
                  icon={<BarChart3 className="w-5 h-5 text-white" />}
                  trend="Hamma vaqt"
                />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 mb-10">
                {/* Daily Leads Chart */}
                <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                      <h3 className="font-black text-xl text-slate-900 tracking-tight">Leadlar Dinamikasi</h3>
                      <p className="text-xs text-slate-400 font-bold uppercase mt-1">Kunlik yangi leadlar soni</p>
                    </div>
                    <div className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
                      {(['week', 'month', 'all'] as const).map((r) => (
                        <button
                          key={r}
                          onClick={() => setChartRange(r)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                            chartRange === r
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {r === 'week' ? 'Oxirgi hafta' : r === 'month' ? 'Oxirgi oy' : 'Hamma vaqt'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart 
                        data={(() => {
                          const dRange = (() => {
                            let days = 7;
                            if (chartRange === 'month') {
                              days = 30;
                            } else if (chartRange === 'all') {
                              if (activeDashboardLeads.length > 0) {
                                const parseLeadDate = (l: any) => l.createdAt?.toDate ? l.createdAt.toDate() : new Date(l.createdAt);
                                const dates = activeDashboardLeads.map(l => parseLeadDate(l).getTime()).filter(t => !isNaN(t));
                                if (dates.length > 0) {
                                  const minTime = Math.min(...dates);
                                  const oldestDate = new Date(minTime);
                                  oldestDate.setHours(0,0,0,0);
                                  const today = new Date();
                                  today.setHours(0,0,0,0);
                                  const diffTime = Math.abs(today.getTime() - oldestDate.getTime());
                                  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                                  days = Math.max(7, Math.min(180, diffDays + 1));
                                }
                              } else {
                                days = 30;
                              }
                            }
                            return Array.from({ length: days }, (_, i) => {
                              const d = new Date();
                              d.setDate(d.getDate() - i);
                              return d.toDateString();
                            }).reverse();
                          })();
                          
                          return dRange.map(dateStr => {
                            const count = currentlyFilteredLeads.filter(l => {
                              const leadDate = l.createdAt?.toDate ? l.createdAt.toDate() : new Date(l.createdAt);
                              return leadDate && leadDate.toDateString() === dateStr;
                            }).length;
                            return {
                              date: dateStr.split(' ').slice(1, 3).join(' '),
                              count
                            };
                          });
                        })()}
                      >
                        <defs>
                          <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={business.theme === 'orange' ? '#f97316' : '#6366f1'} stopOpacity={0.1}/>
                            <stop offset="95%" stopColor={business.theme === 'orange' ? '#f97316' : '#6366f1'} stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 600 }} />
                        <YAxis hide />
                        <Tooltip 
                          contentStyle={{ 
                            borderRadius: '16px', 
                            border: 'none', 
                            boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                            fontSize: '12px',
                            fontWeight: 'bold'
                          }} 
                        />
                        <Area type="monotone" dataKey="count" stroke={business.theme === 'orange' ? '#f97316' : '#6366f1'} strokeWidth={4} fillOpacity={1} fill="url(#colorCount)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Source Distribution */}
                <div className="bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-200">
                   <div className="flex items-center justify-between mb-8">
                      <div>
                        <h3 className="font-black text-xl text-slate-900 tracking-tight">Manbalar bo'yicha</h3>
                        <p className="text-xs text-slate-400 font-bold uppercase mt-1">Leadlar qayerdan kelmoqda</p>
                      </div>
                      <PieChartIcon className="w-5 h-5 text-slate-300" />
                   </div>
                   <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                         <PieChart>
                            <Pie
                               data={(() => {
                                 const sources: Record<string, number> = {};
                                 currentlyFilteredLeads.forEach(l => {
                                   let src = l.source || 'Noma\'lum';
                                   
                                   // Map by platform or source
                                   const normalized = src.toLowerCase();
                                   if (l.platform === 'telegram') {
                                     src = "Telegram bot";
                                   } else if (normalized.includes('facebook') || normalized.includes('fb ads')) {
                                     src = "Facebook ads";
                                   }
                                   
                                   sources[src] = (sources[src] || 0) + 1;
                                 });
                                 return Object.entries(sources).map(([name, value]) => ({ 
                                   name: `${name} (${value})`, 
                                   value 
                                 })).sort((a, b) => b.value - a.value).slice(0, 5);
                               })()}
                               cx="50%"
                               cy="50%"
                               innerRadius={60}
                               outerRadius={80}
                               paddingAngle={5}
                               dataKey="value"
                            >
                               {[ '#6366f1', '#f59e0b', '#10b981', '#f43f5e', '#8b5cf6' ].map((color, index) => (
                                 <Cell key={`cell-${index}`} fill={color} />
                               ))}
                            </Pie>
                            <Tooltip />
                            <Legend />
                         </PieChart>
                      </ResponsiveContainer>
                   </div>
                </div>
              </div>

              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-200 mb-10 overflow-hidden">
                <div className="flex items-center justify-between mb-8">
                   <div>
                      <h3 className="font-black text-xl text-slate-900 tracking-tight">Operatorlar Statistikasi</h3>
                      <p className="text-xs text-slate-400 font-bold uppercase mt-1">To'liq tahlil</p>
                   </div>
                   <Users className="w-5 h-5 text-slate-300" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {processedOperators.map(op => {
                    // Match all IDs for this operator name to get accurate stats
                    const sharingNameIds = operators
                      .filter(o => o.name === op.name)
                      .map(o => o.id);

                    const opLeads = activeDashboardLeads.filter(l => sharingNameIds.includes(l.operatorId || ''));
                    const won = opLeads.filter(l => l.status === 'won').length;
                    const lost = opLeads.filter(l => l.status === 'lost').length;
                    const interview = opLeads.filter(l => l.status === 'interview').length;
                    const totalFollowup = opLeads.filter(l => l.status === 'negotiating' || l.status === 'interview').length;
                    const conversion = opLeads.length > 0 ? (won / opLeads.length * 100).toFixed(1) : 0;
                    
                    return (
                      <div key={op.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex items-center gap-3 mb-3">
                          <div className={`w-8 h-8 rounded-lg ${themeClass.replace('bg-', 'bg-')}/10 flex items-center justify-center font-bold ${themeText} text-xs`}>
                             {op.name[0]}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-800 truncate">{op.name}</p>
                            <p className="text-[9px] font-black uppercase text-slate-400 tracking-tighter">Konversiya: {conversion}%</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                           <div className="text-center">
                              <p className="text-[8px] font-black uppercase text-slate-400">Qabul</p>
                              <p className="text-sm font-black text-emerald-600">{won}</p>
                           </div>
                           <div className="text-center">
                              <p className="text-[8px] font-black uppercase text-slate-400">Rad etildi</p>
                              <p className="text-sm font-black text-red-500">{lost}</p>
                           </div>
                           <div className="text-center">
                              <p className="text-[8px] font-black uppercase text-slate-400">Suxbatga</p>
                              <p className="text-sm font-black text-amber-500">{totalFollowup}</p>
                           </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-8 mb-10">
                <div className="bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-200">
                   <div className="flex items-center justify-between mb-8">
                      <div>
                        <h3 className="font-black text-xl text-slate-900 tracking-tight">Statuslar tahlili</h3>
                        <p className="text-xs text-slate-400 font-bold uppercase mt-1">Leadlar oqimi holati</p>
                      </div>
                      <BarChart3 className="w-5 h-5 text-slate-300" />
                   </div>
                   <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                         <BarChart data={Object.entries(statusLabels).filter(([key]) => activeDashboardTab === 'school' || key !== "9-sinflar").map(([key, info]) => ({
                            name: info.label,
                            count: activeDashboardLeads.filter(l => l.status === key).length,
                            color: info.bg.replace('bg-', '') // approximate color mapping logic
                         }))}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis 
                               dataKey="name" 
                               axisLine={false} 
                               tickLine={false} 
                               tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                            />
                            <YAxis 
                               axisLine={false} 
                               tickLine={false} 
                               tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                            />
                            <Tooltip 
                               cursor={{ fill: '#f8fafc' }}
                               contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                            />
                            <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                                {Object.entries(statusLabels).filter(([key]) => activeDashboardTab === 'school' || key !== "9-sinflar").map((entry, index) => (
                                 <Cell 
                                   key={`cell-${index}`} 
                                   fill={
                                     entry[0] === 'won' ? '#10b981' : 
                                     entry[0] === 'lost' ? '#64748b' : 
                                     entry[0] === 'unanswered' ? '#f43f5e' : 
                                     entry[0] === 'interview' ? '#f59e0b' : 
                                     entry[0] === 'keraksiz' ? '#ef4444' : 
                                     '#6366f1'
                                   } 
                                 />
                               ))}
                            </Bar>
                         </BarChart>
                      </ResponsiveContainer>
                   </div>
                </div>
              </div>

            </motion.div>
          )}

          {activeView === 'chats' && (
            <motion.div 
               key="chats"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="flex h-full"
            >
              <aside className="w-80 border-r border-slate-200 flex flex-col bg-white">
                <div className="p-4 border-b border-slate-100">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input type="text" placeholder="Qidirish..." className="w-full bg-slate-100 border-none rounded-xl py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-indigo-100 outline-none" />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {chats.map(chat => (
                    <button
                      key={chat.id}
                      onClick={() => setActiveChatId(chat.id)}
                      className={`w-full p-4 flex flex-col transition-all border-b border-slate-50 hover:bg-slate-50 text-left ${activeChatId === chat.id ? `${themeClass}/10` : ''}`}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex items-center gap-2 truncate pr-2">
                          <MessageCircle className="w-3 h-3 text-blue-500 shrink-0" />
                          <span className="font-bold text-sm text-slate-900 truncate">{chat.firstName} {chat.lastName}</span>
                          {(chat.unreadCount || 0) > 0 && (
                            <span className="w-4 h-4 bg-red-500 text-white text-[8px] flex items-center justify-center rounded-full font-black animate-pulse">
                              {chat.unreadCount}
                            </span>
                          )}
                        </div>
                        <span className="text-[9px] text-slate-400 font-bold">{chat.updatedAt?.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate pl-5">{chat.lastMessage}</p>
                    </button>
                  ))}
                </div>
              </aside>

              <div className="flex-1 flex flex-col">
                {activeChat ? (
                  <>
                    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0">
                      <div className="flex items-center gap-3">
                         <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-indigo-400 border border-slate-200 relative">
                            {activeChat.firstName?.[0] || activeChat.firstName?.charAt(0) || '?'}
                            <div className="absolute -bottom-1 -right-1 bg-white p-0.5 rounded-full border border-slate-100">
                              {activeChat.platform === 'telegram' ? <MessageCircle className="w-3 h-3 text-blue-500" /> : <Instagram className="w-3 h-3 text-pink-500" />}
                            </div>
                         </div>
                         <div>
                            <h2 className="text-sm font-bold text-slate-800">{activeChat.firstName} {activeChat.lastName}</h2>
                            <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest">{activeChat.platform}</p>
                         </div>
                      </div>
                    </header>
                    <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50">
                    {messages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex ${msg.sender === "admin" ? "justify-end" : "justify-start"}`}
                          >
                            <div className={`max-w-[75%] px-4 py-3 rounded-[1.25rem] text-sm leading-relaxed shadow-sm transition-all ${msg.sender === "admin" ? "bg-slate-900 text-white rounded-tr-none" : "bg-white text-slate-800 border border-slate-100 rounded-tl-none"}`}>
                              <p className="whitespace-pre-wrap">{msg.text}</p>
                              <div className={`text-[9px] mt-1.5 opacity-40 font-bold ${msg.sender === "admin" ? "text-right" : "text-left"}`}>
                                {msg.timestamp?.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </div>
                            </div>
                          </div>
                   ))}
                      <div ref={messagesEndRef} />
                    </div>
                    <div className="p-4 bg-white border-t border-slate-200">
                       <form onSubmit={handleSendMessage} className="flex gap-2 max-w-4xl mx-auto">
                        <input
                          type="text"
                          value={inputText}
                          onChange={(e) => setInputText(e.target.value)}
                          placeholder="Habar yozing..."
                          className="flex-1 bg-slate-100 border-none rounded-xl text-sm px-4 focus:ring-2 focus:ring-indigo-100 outline-none"
                        />
                        <button 
                          disabled={!inputText.trim() || isSending} 
                          className={`${themeClass} text-white p-3 rounded-xl ${themeHover} transition-all disabled:opacity-50`}
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
                    <MessageCircle className="w-16 h-16 opacity-10 mb-4" />
                    <p className="text-sm font-bold uppercase tracking-widest">Muloqotni boshlash uchun chatni tanlang</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeView === 'leads' && (
            <motion.div 
               id="leads-view-container"
               key="leads"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="p-8 h-full overflow-y-auto"
            >
              <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div>
                  <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">T-CRM Lead Management</h1>
                  <p className="text-slate-500 mt-1">Barcha mijozlar va statuslar nazorati.</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setShowAddLead(true)} 
                    className={`${themeClass} text-white px-6 py-2 rounded-xl text-xs font-bold ${themeHover} transition-all shadow-lg shadow-slate-200`}
                  >
                    + Yangi Lead Qo'shish
                  </button>
                </div>
              </header>

              <div className="mb-6 relative max-w-2xl">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  placeholder="Leadlar bo'yicha qidiruv (ism, tel, manzil, izoh)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`block w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-sm focus:ring-2 ${themeRing} outline-none shadow-sm transition-all`}
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery("")}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                    title="Qidiruvni tozalash"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Followups Notification Banner */}
              {operatorFollowups.length > 0 && (
                <div className="mb-6 bg-amber-50/50 border border-amber-200 rounded-2xl p-6 shadow-sm">
                  <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between mb-4 border-b border-amber-200/50 pb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                        <BellRing className="w-4 h-4 animate-bounce" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Qayta bog'lanish eslatmalari ({operatorFollowups.length})</h3>
                        <p className="text-xs text-slate-500">Mijozlar bilan belgilangan qoidalar bo'yicha bog'lanish muddati keldi</p>
                      </div>
                    </div>
                    
                    {/* Status filter switcher */}
                    <div className="flex flex-wrap gap-1 bg-amber-100/60 p-1 rounded-xl w-fit">
                      {(['all', 'unanswered', 'negotiating', 'interview'] as const).map((s) => {
                        const count = s === 'all' 
                          ? operatorFollowups.length 
                          : operatorFollowups.filter(x => x.status === s).length;
                        return (
                          <button
                            key={s}
                            id={`followup-filter-${s}`}
                            onClick={() => setFollowupStatusFilter(s)}
                            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              followupStatusFilter === s
                                ? 'bg-amber-600 text-white shadow-sm'
                                : 'text-amber-800 hover:bg-amber-200/50'
                            }`}
                          >
                            {s === 'all' ? 'Barchasi' : statusLabels[s]?.label || s} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  
                  {filteredOperatorFollowups.length === 0 ? (
                    <div className="py-8 text-center bg-white/50 border border-dashed border-amber-200 rounded-xl">
                      <p className="text-xs font-bold text-amber-700">Ushbu holat bo'yicha qayta bog'lanish eslatmalari mavjud emas.</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-amber-200 overflow-x-auto min-w-full max-h-[450px]">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-amber-50/50 text-[10px] uppercase font-black tracking-widest text-amber-900/60 border-b border-amber-100">
                            <th className="px-2 py-4 w-10 text-center">#</th>
                            <th className="px-6 py-4">Lead Ismi</th>
                            <th className="px-6 py-4">Yoshi</th>
                            <th className="px-6 py-4">Kontakt</th>
                            <th className="px-6 py-4">Yo'nalish</th>
                            {activeBusinessId !== 'shahrisabz' && (
                              <th className="px-6 py-4">Sertifikat</th>
                            )}
                            <th className="px-6 py-4">Kelgan vaqti</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Izoh</th>
                            <th className="px-6 py-4 text-right">Amallar</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredOperatorFollowups.map(lead => {
                            const leadIndex = allBusinessLeads.findIndex(l => l.id === lead.id);
                            const leadNumber = leadIndex !== -1 ? allBusinessLeads.length - leadIndex : 0;
                            
                            let daysAgo = 0;
                            try {
                              const leadTime = lead.updatedAt?.toMillis?.() || lead.createdAt?.toMillis?.() || lead.updatedAt?.toDate?.()?.getTime() || lead.createdAt?.toDate?.()?.getTime() || (lead.updatedAt ? new Date(lead.updatedAt).getTime() : 0) || (lead.createdAt ? new Date(lead.createdAt).getTime() : 0);
                              if (leadTime) {
                                daysAgo = Math.floor((Date.now() - leadTime) / (1000 * 60 * 60 * 24));
                              }
                            } catch (e) {}

                            return (
                              <tr id={`followup-row-${lead.id}`} key={lead.id} className="hover:bg-amber-50/20 transition-colors group text-xs text-slate-700">
                                <td className="px-2 py-4 text-center">
                                  <span className="text-[10px] font-black text-slate-300 group-hover:text-amber-500 transition-colors tabular-nums">
                                    #{leadNumber}
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${statusLabels[lead.status]?.bg || "bg-slate-150"} ${statusLabels[lead.status]?.color || "text-slate-700"}`}>
                                      {lead.fullName?.[0] || 'L'}
                                    </div>
                                    <div>
                                       <p className="font-bold text-sm text-slate-700">{lead.fullName}</p>
                                       <div className="flex items-center gap-1.5 mt-0.5">
                                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${
                                            lead.platform === 'facebook' || lead.platform === 'facebook_form' ? 'bg-blue-100 text-blue-600' :
                                            lead.platform === 'telegram' ? 'bg-sky-100 text-sky-600' :
                                            'bg-slate-100 text-slate-500'
                                          }`}>
                                            {lead.platform === 'facebook' || lead.platform === 'facebook_form' ? <Facebook className="w-2 h-2" /> : 
                                             lead.platform === 'telegram' ? 'TG' : 
                                             lead.platform === 'manual' ? 'MANU' : 'WEB'}
                                          </span>
                                          <p className="text-[10px] text-slate-400 truncate max-w-[100px] font-medium italic">{(lead.source || "Manual").replace('Telegram Bot ', '').replace('FB Ads: ', '')}</p>
                                       </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                   <span className="text-xs text-slate-600">
                                     {lead.age ? `${lead.age} yosh` : "---"}
                                   </span>
                                </td>
                                <td className="px-6 py-4">
                                   <div className="space-y-1 text-xs text-slate-600">
                                     <a href={`tel:${lead.phone}`} className="flex items-center gap-2 hover:text-indigo-600 transition-colors group/tel">
                                       <Phone className="w-3 h-3 opacity-40 text-indigo-500 group-hover/tel:opacity-100" /> 
                                       <span className="font-bold">{lead.phone}</span>
                                     </a>
                                     <div className="text-[10px] text-slate-400 pl-5">{lead.address || "Manzil yo'q"}</div>
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                   <span className="text-xs font-medium text-slate-600 px-2 py-1 bg-slate-100 rounded-md">
                                     {lead.direction || "Yo'nalishsiz"}
                                   </span>
                                </td>
                                {activeBusinessId !== 'shahrisabz' && (
                                  <td className="px-6 py-4">
                                     <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-md ${lead.certified === 'Ha' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                                       {lead.certified || "---"}
                                     </span>
                                  </td>
                                )}
                                <td className="px-6 py-4">
                                   <div className="text-xs font-bold text-slate-500">
                                     {lead.createdAt?.toDate() ? formatUzbekDate(lead.createdAt.toDate()) : "---"}
                                     <span className="block text-[10px] text-slate-400 font-medium">
                                       {lead.createdAt?.toDate().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                                     </span>
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex flex-col items-center gap-1.5 justify-center">
                                    {(() => {
                                      const isOwner = lead.operatorId === user?.uid;
                                      const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                                      const canEdit = isOwner || isAdmin;
                                      
                                      return (
                                        <select 
                                          disabled={isUpdating === lead.id || !canEdit}
                                          value={lead.status}
                                          onChange={(e) => updateLeadStatus(lead.id, e.target.value as Lead["status"])}
                                          className={`text-[9px] font-black uppercase rounded-lg px-2 py-1.5 bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-100 outline-none cursor-pointer transition-all shadow-sm disabled:opacity-50 min-w-[110px] appearance-none text-center ${statusLabels[lead.status]?.color || "text-slate-700"}`}
                                        >
                                           {Object.entries(statusLabels).filter(([val]) => val !== "9-sinflar").map(([val, info]) => {
                                             return <option key={val} value={val}>{info.label}</option>
                                           })}
                                        </select>
                                      );
                                    })()}
                                    <span className="text-[10px] font-bold text-amber-600 whitespace-nowrap">
                                      ({daysAgo || 1} kun o'tdi)
                                    </span>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                   {(() => {
                                     const isOwner = lead.operatorId === user?.uid;
                                     const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                                     const canEdit = isOwner || isAdmin;
                                     
                                     return (
                                       <button 
                                         onClick={() => {
                                           setShowCommentModal(lead);
                                           setCommentText(lead.comment || "");
                                         }}
                                         disabled={!canEdit}
                                         className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all disabled:opacity-50 ${lead.comment ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                                         title={lead.comment || "Izoh qoldirish"}
                                       >
                                         <MessageCircle className="w-4 h-4" />
                                       </button>
                                     );
                                   })()}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex items-center gap-1.5 justify-end">
                                    {(() => {
                                      const isOwner = lead.operatorId === user?.uid;
                                      const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                                      const hasAccess = isOwner || isAdmin;
                                      
                                      if (!hasAccess && !isAdminEmail) return null;
                                      
                                      return (
                                        <div className="relative inline-block text-left">
                                          <button 
                                             onClick={(e) => {
                                               e.stopPropagation();
                                               setOpenMenuId(openMenuId === lead.id ? null : lead.id);
                                             }}
                                             className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-all border border-transparent hover:border-slate-200"
                                          >
                                             <MoreVertical className="w-4 h-4" />
                                          </button>
                                          {openMenuId === lead.id && (
                                            <div className="absolute right-0 top-8 bg-white border border-slate-150 shadow-2xl rounded-2xl p-2 z-[60] min-w-[130px] text-left transition-all">
                                              <button 
                                                onClick={() => { setEditingLead(lead); setOpenMenuId(null); }}
                                                className="w-full text-left px-3 py-2 text-[10px] font-bold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-all flex items-center gap-2"
                                              >
                                                <Users className="w-3.5 h-3.5" />
                                                Tahrirlash
                                              </button>
                                              {isAdminEmail && (
                                                <button 
                                                  onClick={() => { setLeadToDelete(lead.id); setOpenMenuId(null); }}
                                                  className="w-full text-left px-3 py-2 text-[10px] font-bold text-red-500 hover:bg-red-50 rounded-xl transition-all flex items-center gap-2"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                  O'chirish
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })()}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-x-auto min-w-full">
                <table id="leads-table" className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 text-[10px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100">
                      <th className="px-2 py-4 w-10 text-center">#</th>
                      <th className="px-6 py-4">Lead Ismi</th>
                      <th className="px-6 py-4">Yoshi</th>
                      <th className="px-6 py-4">Kontakt</th>
                      <th className="px-6 py-4">Yo'nalish</th>
                      {activeBusinessId !== 'shahrisabz' && <th className="px-6 py-4">Sertifikat</th>}
                      <th className="px-6 py-4">Kelgan vaqti</th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => setShowOperatorSelect(true)}>
                        <div className="flex items-center gap-2">
                          Mas'ul Operator
                          <Filter className={`w-3 h-3 ${operatorFilter ? themeText : 'text-slate-300'}`} />
                        </div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => setShowStatusSelectModal(true)}>
                        <div className="flex items-center gap-2">
                          Status {statusFilter ? `(${leadsForStatusCounts.filter(l => l.status === statusFilter).length})` : ""}
                          <Filter className={`w-3 h-3 ${statusFilter ? themeText : 'text-slate-300'}`} />
                        </div>
                      </th>
                      <th className="px-6 py-4">Izoh</th>
                      <th className="px-6 py-4 text-right">Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {paginatedLeads.map(lead => {
                      const leadIndex = allBusinessLeads.findIndex(l => l.id === lead.id);
                      const leadNumber = leadIndex !== -1 ? allBusinessLeads.length - leadIndex : 0;
                      
                      return (
                        <tr id={`lead-row-${lead.id}`} key={lead.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-2 py-5 text-center">
                            <span className="text-[10px] font-black text-slate-300 group-hover:text-amber-500 transition-colors tabular-nums">
                              #{leadNumber}
                            </span>
                          </td>
                          <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${statusLabels[lead.status].bg} ${statusLabels[lead.status].color}`}>
                              {lead.fullName?.[0] || 'L'}
                            </div>
                            <div>
                               <p className="font-bold text-sm text-slate-700">{lead.fullName}</p>
                               <div className="flex items-center gap-1.5 mt-0.5">
                                  <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded ${
                                    lead.platform === 'facebook' || lead.platform === 'facebook_form' ? 'bg-blue-100 text-blue-600' :
                                    lead.platform === 'telegram' ? 'bg-sky-100 text-sky-600' :
                                    'bg-slate-100 text-slate-500'
                                  }`}>
                                    {lead.platform === 'facebook' || lead.platform === 'facebook_form' ? <Facebook className="w-2 h-2" /> : 
                                     lead.platform === 'telegram' ? 'TG' : 
                                     lead.platform === 'manual' ? 'MANU' : 'WEB'}
                                  </span>
                                  <p className="text-[10px] text-slate-400 truncate max-w-[100px] font-medium italic">{(lead.source || "Manual").replace('Telegram Bot ', '').replace('FB Ads: ', '')}</p>
                               </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                           <span className="text-xs text-slate-600">
                             {lead.age ? `${lead.age} yosh` : "---"}
                           </span>
                        </td>
                        <td className="px-6 py-5">
                          {(() => {
                            const isOwner = lead.operatorId === user?.uid;
                            const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                            const hasAccess = isOwner || isAdmin;
                            
                            return (
                              <div className="space-y-1 text-xs text-slate-600">
                                {hasAccess ? (
                                  <a href={`tel:${lead.phone}`} className="flex items-center gap-2 hover:text-indigo-600 transition-colors group/tel">
                                    <Phone className="w-3 h-3 opacity-40 text-indigo-500 group-hover/tel:opacity-100" /> 
                                    <span className="font-bold">{lead.phone}</span>
                                  </a>
                                ) : (
                                  <div className="flex items-center gap-2 text-slate-400 select-none cursor-not-allowed">
                                    <Phone className="w-3 h-3 opacity-40 text-slate-400" /> 
                                    <span className="font-bold">{lead.phone}</span>
                                  </div>
                                )}
                                <div className="text-[10px] text-slate-400 pl-5">{lead.address || "Manzil yo'q"}</div>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-6 py-5">
                           <span className="text-xs font-medium text-slate-600 px-2 py-1 bg-slate-100 rounded-md">
                             {lead.direction || "Yo'nalishsiz"}
                           </span>
                        </td>
                        {activeBusinessId !== 'shahrisabz' && (
                          <td className="px-6 py-5">
                             <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-md ${lead.certified === 'Ha' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                               {lead.certified || "---"}
                             </span>
                          </td>
                        )}
                        <td className="px-6 py-5">
                           <div className="text-xs font-bold text-slate-500">
                             {lead.createdAt?.toDate() ? formatUzbekDate(lead.createdAt.toDate()) : "---"}
                             <span className="block text-[10px] text-slate-400 font-medium">
                               {lead.createdAt?.toDate().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                             </span>
                           </div>
                        </td>
                        <td className="px-6 py-5">
                          {lead.operatorId ? (
                            <div className={`flex items-center gap-2 text-xs font-black ${themeText} ${themeClass === 'bg-orange-600' ? 'bg-orange-50' : 'bg-indigo-50'} px-3 py-2 rounded-xl border border-transparent max-w-[150px] uppercase tracking-tighter shrink-0`}>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span className="truncate">{lead.operatorName}</span>
                           </div>
                          ) : (
                            <button 
                              disabled={isUpdating === lead.id}
                              onClick={async () => {
                                if(!user) return;
                                await updateLeadInfo(lead.id, { 
                                  operatorId: user.uid, 
                                  operatorName: userProfile?.fullName || "Operator" 
                                });
                              }}
                              className="w-full bg-indigo-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95 disabled:opacity-50"
                            >
                              {isUpdating === lead.id ? "Yuklanmoqda..." : "Qabul qilish"}
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-5">
                          {(() => {
                            const isOwner = lead.operatorId === user?.uid;
                            const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                            const canEdit = isOwner || isAdmin;
                            
                            return (
                              <select 
                                disabled={isUpdating === lead.id || !canEdit}
                                value={lead.status}
                                onChange={(e) => updateLeadStatus(lead.id, e.target.value as Lead["status"])}
                                className={`text-[9px] font-black uppercase rounded-lg px-2 py-1.5 bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-100 outline-none cursor-pointer transition-all shadow-sm disabled:opacity-50 min-w-[110px] appearance-none text-center ${statusLabels[lead.status].color}`}
                              >
                                 {Object.entries(statusLabels).filter(([val]) => val !== "9-sinflar").map(([val, info]) => {
                                   return <option key={val} value={val}>{info.label}</option>
                                 })}
                              </select>
                            );
                          })()}
                        </td>
                        <td className="px-6 py-5">
                           {(() => {
                             const isOwner = lead.operatorId === user?.uid;
                             const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                             const canEdit = isOwner || isAdmin;
                             
                             return (
                               <button 
                                 onClick={() => {
                                   setShowCommentModal(lead);
                                   setCommentText(lead.comment || "");
                                 }}
                                 disabled={!canEdit}
                                 className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all disabled:opacity-50 ${lead.comment ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                                 title={lead.comment || "Izoh qoldirish"}
                               >
                                 <MessageCircle className="w-4 h-4" />
                               </button>
                             );
                           })()}
                        </td>
                        <td className="px-6 py-5 text-right relative">
                           {(() => {
                             const isOwner = lead.operatorId === user?.uid;
                             const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                             const hasAccess = isOwner || isAdmin;
                             
                             if (!hasAccess && !isAdminEmail) return <div className="text-slate-300 pr-3">-</div>;
                             
                             return (
                               <div className="relative inline-block">
                                 <button 
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(openMenuId === lead.id ? null : lead.id);
                                    }}
                                    className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-all border border-transparent hover:border-slate-200"
                                 >
                                    <MoreVertical className="w-4 h-4" />
                                 </button>
                                 {openMenuId === lead.id && (
                                   <div className="absolute right-0 top-10 bg-white border border-slate-100 shadow-2xl rounded-2xl p-2 z-[60] min-w-[140px] transition-all animate-in fade-in slide-in-from-top-2">
                                     <button 
                                       onClick={() => { setEditingLead(lead); setOpenMenuId(null); }}
                                       className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-all flex items-center gap-2"
                                     >
                                       <Users className="w-3.5 h-3.5" />
                                       Tahrirlash
                                     </button>
                                     {isAdminEmail && (
                                       <button 
                                         onClick={() => { setLeadToDelete(lead.id); setOpenMenuId(null); }}
                                         className="w-full text-left px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-50 rounded-xl transition-all flex items-center gap-2"
                                       >
                                         <Trash2 className="w-3.5 h-3.5" />
                                         O'chirish
                                       </button>
                                     )}
                                   </div>
                                 )}
                               </div>
                             );
                           })()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                </table>
              </div>

              {renderPagination(leadsPage, totalLeadsPages, setLeadsPage)}
            </motion.div>
          )}
          
          {activeView === 'won_leads' && activeBusinessId === 'smart_consulting' && (
            <motion.div 
              key="won_leads"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              className="p-8 h-full overflow-y-auto"
            >
              <header className="mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                    Jarayonlar
                    <span className="bg-emerald-100 text-emerald-600 text-[10px] uppercase px-3 py-1 rounded-full border border-emerald-200">
                      {businessFilteredLeads.filter(l => l.status === 'won').length} Talaba
                    </span>
                  </h1>
                  <p className="text-slate-500 mt-1">Qabul qilingan studentlar bilan ishlash va progress monitoringi.</p>
                </div>
                
                <div className="flex gap-4">
                  <div className="relative group">
                    <button 
                      onClick={() => setShowOperatorSelect(!showOperatorSelect)}
                      className={`px-4 py-3 bg-white border border-slate-200 rounded-2xl flex items-center gap-2 text-xs font-bold transition-all hover:border-indigo-400 shadow-sm ${operatorFilter ? themeText : 'text-slate-600'}`}
                    >
                      <Filter className="w-4 h-4" />
                      {operatorFilter ? processedOperators.find(o => o.id === operatorFilter)?.name : "Barcha Operatorlar"}
                    </button>
                    <AnimatePresence>
                      {showOperatorSelect && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-100 shadow-2xl rounded-2xl p-4 z-50 overflow-hidden"
                        >
                          <div className="space-y-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                            <button 
                              onClick={() => { setOperatorFilter(null); setShowOperatorSelect(false); }}
                              className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all border ${!operatorFilter ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-transparent hover:bg-slate-100'}`}
                            >
                              Hammasi
                            </button>
                            {processedOperators.map(op => (
                              <button 
                                key={op.id}
                                onClick={() => { setOperatorFilter(op.id); setShowOperatorSelect(false); }}
                                className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all border ${operatorFilter === op.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 text-slate-600 border-transparent hover:bg-slate-100'}`}
                              >
                                {op.name}
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </header>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xlg:grid-cols-3 gap-8 pb-2">
                {paginatedWonLeads.map(student => (
                    <motion.div 
                      key={student.id}
                      layout
                      className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all p-8 flex flex-col relative overflow-hidden group"
                    >
                      <div className="absolute -right-10 -top-10 w-32 h-32 bg-slate-50 rounded-full group-hover:scale-150 transition-transform duration-700 pointer-events-none opacity-50"></div>
                      
                      <div className="flex justify-between items-start mb-6 z-10">
                        <div className="flex items-center gap-4">
                          <div className={`w-14 h-14 ${themeClass} bg-opacity-10 rounded-2xl flex items-center justify-center ${themeText} font-black text-xl italic`}>
                            {student.fullName[0]}
                          </div>
                          <div>
                            <h3 className="font-black text-slate-900 text-lg leading-tight truncate max-w-[150px]">{student.fullName}</h3>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1 flex items-center gap-1">
                              ID: #{student.id.slice(0, 5)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 p-1 bg-slate-50 rounded-xl border border-slate-100">
                           <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600" title="Telegram">
                              <MessageCircle className="w-4 h-4" />
                           </div>
                           <a href={`tel:${student.phone}`} className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 hover:bg-emerald-100 transition-colors" title="Qo'ng'iroq">
                              <Phone className="w-4 h-4" />
                           </a>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 mb-8 z-10">
                         <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                            <span className="block text-[8px] font-black uppercase text-slate-400 tracking-wider mb-1">Yo'nalish</span>
                            <span className="text-sm font-bold text-slate-700">{student.direction || "---"}</span>
                         </div>
                         <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                            <span className="block text-[8px] font-black uppercase text-slate-400 tracking-wider mb-1">Operator</span>
                            <span className="text-sm font-bold text-slate-700 truncate block">{student.operatorName?.split(' ')[0]}</span>
                         </div>
                      </div>

                      <div className="space-y-4 pt-4 border-t border-slate-50 z-10">
                        <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-4">Progress Monitoring</h4>
                        
                        <div className="space-y-5">
                          {[
                            { label: "University", icon: GraduationCap, color: "text-indigo-500", barColor: "bg-indigo-500", cat: "University" },
                            { label: "Visa Support", icon: Globe, color: "text-orange-500", barColor: "bg-orange-400", cat: "Visa" },
                            { label: "Finance & Fees", icon: Banknote, color: "text-emerald-500", barColor: "bg-emerald-500", cat: "Finance" }
                          ].map(item => {
                            const catSteps = PROGRESS_STEPS.filter(s => s.category === item.cat);
                            const doneCount = catSteps.filter(s => student.progress?.[s.id]).length;
                            const percentage = (doneCount / catSteps.length) * 100;
                            
                            return (
                              <div key={item.label} className="space-y-2">
                                <div className="flex items-center justify-between">
                                   <span className="flex items-center gap-2 text-[10px] font-bold text-slate-600">
                                      <item.icon className={`w-3.5 h-3.5 ${item.color}`} />
                                      {item.label}
                                   </span>
                                   <span className="text-[9px] font-bold text-slate-400 uppercase italic">
                                     {percentage === 100 ? "Finished" : percentage > 0 ? "In Progress" : "Pending"}
                                   </span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                   <motion.div 
                                      initial={{ width: 0 }}
                                      animate={{ width: `${percentage}%` }}
                                      className={`h-full ${item.barColor} rounded-full ${percentage > 0 ? 'shadow-[0_0_8px_rgba(0,0,0,0.1)]' : ''}`} 
                                   />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <button 
                        onClick={() => {
                          setSelectedProgressStudent(student);
                          setTempProgress(student.progress || {});
                        }}
                        className="w-full mt-10 py-4 bg-slate-900 text-white rounded-2xl flex items-center justify-center gap-3 group/btn hover:bg-black transition-all active:scale-95 z-10"
                      >
                         <span className="text-[10px] font-black uppercase tracking-widest italic leading-none pt-0.5">Yutuqlarni boshqarish</span>
                         <ChevronRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                      </button>
                    </motion.div>
                  ))}
              </div>

              {businessFilteredLeads.filter(l => l.status === 'won').length === 0 && (
                <div className="flex flex-col items-center justify-center h-64 grayscale opacity-40">
                  <Activity className="w-16 h-16 text-slate-300 mb-4" />
                  <p className="font-bold text-slate-400 uppercase text-xs tracking-widest">Hozircha muvaffaqiyatli leadlar yo'q</p>
                </div>
              )}

              {renderPagination(wonLeadsPage, totalWonLeadsPages, setWonLeadsPage)}

              {/* Progress Management Modal */}
              <AnimatePresence>
                {selectedProgressStudent && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.9, opacity: 0, y: 20 }}
                      className="bg-white rounded-[3rem] w-full max-w-5xl max-h-[85vh] overflow-hidden shadow-2xl flex flex-col"
                    >
                      <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                        <div className="flex items-center gap-4">
                          <div className={`w-12 h-12 ${themeClass} bg-opacity-10 rounded-2xl flex items-center justify-center ${themeText} font-black`}>
                            {selectedProgressStudent.fullName[0]}
                          </div>
                          <div>
                            <h2 className="text-xl font-black text-slate-900">{selectedProgressStudent.fullName}</h2>
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Progress Monitoring / {selectedProgressStudent.direction || "Yo'nalishsiz"}</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => setSelectedProgressStudent(null)}
                          className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center text-slate-400 hover:text-rose-500 hover:border-rose-100 transition-all shadow-sm"
                        >
                          <XCircle className="w-6 h-6" />
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                          {["University", "Visa", "Finance"].map((cat) => (
                            <div key={cat} className="space-y-6">
                              <h3 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-slate-400 border-b border-slate-50 pb-4">
                                {cat === "University" && <GraduationCap className="w-4 h-4 text-indigo-500" />}
                                {cat === "Visa" && <Globe className="w-4 h-4 text-orange-500" />}
                                {cat === "Finance" && <Banknote className="w-4 h-4 text-emerald-500" />}
                                {cat} Protsessi
                              </h3>
                              
                              <div className="space-y-4">
                                {PROGRESS_STEPS.filter(s => s.category === cat).map((step, idx, arr) => {
                                  const isFinished = tempProgress[step.id];
                                  return (
                                    <div key={step.id} className="relative">
                                      <button 
                                        onClick={() => setTempProgress(prev => ({ ...prev, [step.id]: !prev[step.id] }))}
                                        className={`w-full group flex items-start gap-4 p-4 rounded-2xl border transition-all text-left ${isFinished ? 'bg-emerald-50 border-emerald-100' : 'bg-white border-slate-100 hover:border-indigo-200'}`}
                                      >
                                        <div className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center transition-all ${isFinished ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-slate-100 text-slate-300 group-hover:bg-indigo-50 group-hover:text-indigo-400'}`}>
                                          <CheckCircle2 className="w-4 h-4" />
                                        </div>
                                        <div>
                                          <p className={`text-xs font-bold leading-tight ${isFinished ? 'text-emerald-700' : 'text-slate-600'}`}>{step.label}</p>
                                          <p className="text-[9px] font-medium text-slate-400 mt-1 uppercase tracking-tighter">
                                            {isFinished ? "Yakunlangan" : "Kutilmoqda"}
                                          </p>
                                        </div>
                                      </button>
                                      {idx < arr.length - 1 && (
                                        <div className="absolute left-7 top-14 w-0.5 h-6 bg-slate-100 -z-10"></div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-between items-center">
                        <div>
                          <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Umumiy natija</p>
                          <div className="flex items-center gap-3">
                            <div className="h-2 w-48 bg-slate-200 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${(Object.values(tempProgress).filter(Boolean).length / 15) * 100}%` }}
                                className="h-full bg-indigo-500 rounded-full"
                              />
                            </div>
                            <span className="text-xs font-black text-indigo-600">{Math.round((Object.values(tempProgress).filter(Boolean).length / 15) * 100)}%</span>
                          </div>
                        </div>
                        <button 
                          onClick={handleSaveProgress}
                          disabled={isSavingProgress}
                          className={`px-8 py-3 bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-black transition-all flex items-center gap-2 ${isSavingProgress ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          {isSavingProgress ? (
                            <>
                              <Activity className="w-3 h-3 animate-spin" />
                              Saqlanmoqda...
                            </>
                          ) : "Saqlash va Yopish"}
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {activeView === 'school_leads' && activeBusinessId === 'shahrisabz' && (
            <motion.div 
               id="school-leads-view-container"
               key="school_leads"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="p-8 h-full overflow-y-auto"
            >
              <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                <div>
                  <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Leadlar (Maktablar)</h1>
                  <p className="text-slate-500 mt-1">Maktablardan yig'ilgan leadlarni boshqarish tizimi.</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => {
                      setNewLead({ ...newLead, source: "Manual (School CRM)" });
                      setShowAddLead(true);
                    }} 
                    className={`${themeClass} text-white px-6 py-2 rounded-xl text-xs font-bold ${themeHover} transition-all shadow-lg shadow-slate-200`}
                  >
                    + Yangi Lead Qo'shish
                  </button>
                  <label className={`cursor-pointer ${themeClass} text-white px-6 py-2 rounded-xl text-xs font-bold ${themeHover} transition-all shadow-lg shadow-slate-200 flex items-center gap-2`}>
                    <Upload className="w-4 h-4" />
                    XLSX Yuklash (Bulk)
                    <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
              </header>

              <div className="mb-6 relative max-w-2xl">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Search className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  placeholder="Maktab leadlari bo'yicha qidiruv..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="block w-full pl-11 pr-10 py-3 bg-white border border-slate-200 rounded-2xl text-sm focus:ring-2 focus:ring-indigo-100 outline-none shadow-sm transition-all"
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery("")}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                    title="Qidiruvni tozalash"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Followups Notification Banner for School Leads */}
              {operatorSchoolFollowups.length > 0 && (
                <div className="mb-6 bg-amber-50/50 border border-amber-200 rounded-2xl p-6 shadow-sm">
                  <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between mb-4 border-b border-amber-200/50 pb-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                        <BellRing className="w-4 h-4 animate-bounce" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Qayta bog'lanish eslatmalari ({operatorSchoolFollowups.length})</h3>
                        <p className="text-xs text-slate-500">Maktab leadlari bilan belgilangan qoidalar bo'yicha bog'lanish muddati keldi</p>
                      </div>
                    </div>
                    
                    {/* Status filter switcher */}
                    <div className="flex flex-wrap gap-1 bg-amber-100/60 p-1 rounded-xl w-fit">
                      {(['all', 'unanswered', 'negotiating', 'interview'] as const).map((s) => {
                        const count = s === 'all' 
                          ? operatorSchoolFollowups.length 
                          : operatorSchoolFollowups.filter(x => x.status === s).length;
                        return (
                          <button
                            key={s}
                            id={`school-followup-filter-${s}`}
                            onClick={() => setFollowupSchoolStatusFilter(s)}
                            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              followupSchoolStatusFilter === s
                                ? 'bg-amber-600 text-white shadow-sm'
                                : 'text-amber-800 hover:bg-amber-200/50'
                            }`}
                          >
                            {s === 'all' ? 'Barchasi' : statusLabels[s]?.label || s} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  
                  {filteredOperatorSchoolFollowups.length === 0 ? (
                    <div className="py-8 text-center bg-white/50 border border-dashed border-amber-200 rounded-xl">
                      <p className="text-xs font-bold text-amber-700">Ushbu holat bo'yicha qayta bog'lanish eslatmalari eslatmalar paneli bo'sh.</p>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-amber-200 overflow-x-auto min-w-full max-h-[450px]">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-amber-50/50 text-[10px] uppercase font-black tracking-widest text-amber-900/60 border-b border-amber-100">
                            <th className="px-2 py-4 w-10 text-center">#</th>
                            <th className="px-6 py-4">Lead Ismi</th>
                            <th className="px-6 py-4">Yoshi</th>
                            <th className="px-6 py-4">Kontakt</th>
                            <th className="px-6 py-4">Yo'nalish</th>
                            <th className="px-6 py-4">Kelgan vaqti</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Izoh</th>
                            <th className="px-6 py-4 text-right">Amallar</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredOperatorSchoolFollowups.map(lead => {
                            const leadIndex = schoolLeads.findIndex(l => l.id === lead.id);
                            const leadNumber = leadIndex !== -1 ? schoolLeads.length - leadIndex : 0;
                            
                            let daysAgo = 0;
                            try {
                              const leadTime = lead.updatedAt?.toMillis?.() || lead.createdAt?.toMillis?.() || lead.updatedAt?.toDate?.()?.getTime() || lead.createdAt?.toDate?.()?.getTime() || (lead.updatedAt ? new Date(lead.updatedAt).getTime() : 0) || (lead.createdAt ? new Date(lead.createdAt).getTime() : 0);
                              if (leadTime) {
                                daysAgo = Math.floor((Date.now() - leadTime) / (1000 * 60 * 60 * 24));
                              }
                            } catch (e) {}

                            return (
                              <tr id={`school-followup-row-${lead.id}`} key={lead.id} className="hover:bg-amber-50/20 transition-colors group text-xs text-slate-700">
                                <td className="px-2 py-4 text-center">
                                  <span className="text-[10px] font-black text-slate-300 group-hover:text-amber-500 transition-colors tabular-nums">
                                    #{leadNumber}
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-3">
                                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${statusLabels[lead.status]?.bg || "bg-slate-150"} ${statusLabels[lead.status]?.color || "text-slate-700"}`}>
                                      {lead.fullName?.[0] || 'L'}
                                    </div>
                                    <div>
                                       <p className="font-bold text-sm text-slate-700">{lead.fullName}</p>
                                       <div className="flex items-center gap-1.5 mt-0.5">
                                          <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-600 border border-amber-200">
                                            Manba:
                                          </span>
                                          <p className="text-[10px] text-slate-400 truncate max-w-[120px] font-medium italic">{(lead.source || "Maktab Lead").replace('Maktab: ', '')}</p>
                                       </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                   <span className="text-xs text-slate-600">
                                     {lead.age ? `${lead.age} yosh` : "---"}
                                   </span>
                                </td>
                                <td className="px-6 py-4">
                                   <div className="space-y-1 text-xs text-slate-600">
                                     <a href={`tel:${lead.phone}`} className="flex items-center gap-2 hover:text-indigo-600 transition-colors group/tel">
                                       <Phone className="w-3 h-3 opacity-40 text-indigo-500 group-hover/tel:opacity-100" /> 
                                       <span className="font-bold">{lead.phone}</span>
                                     </a>
                                     <div className="text-[10px] text-slate-400 pl-5">{lead.address || "Manzil yo'q"}</div>
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                   <span className="text-xs font-medium text-slate-600 px-2 py-1 bg-slate-100 rounded-md">
                                     {lead.direction || "Yo'nalishsiz"}
                                   </span>
                                </td>
                                <td className="px-6 py-4">
                                   <div className="text-xs font-bold text-slate-500">
                                     {lead.createdAt?.toDate ? formatUzbekDate(lead.createdAt.toDate()) : "---"}
                                     <span className="block text-[10px] text-slate-400 font-medium">
                                       {lead.createdAt?.toDate ? lead.createdAt.toDate().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : ""}
                                     </span>
                                   </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex flex-col items-center gap-1.5 justify-center">
                                    {(() => {
                                      const isOwner = lead.operatorId === user?.uid;
                                      const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                                      const canEdit = isOwner || isAdmin;
                                      
                                      return (
                                        <select 
                                          disabled={isUpdating === lead.id || !canEdit}
                                          value={lead.status}
                                          onChange={(e) => updateLeadStatus(lead.id, e.target.value as Lead["status"])}
                                          className={`text-[9px] font-black uppercase rounded-lg px-2 py-1.5 bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-100 outline-none cursor-pointer transition-all shadow-sm disabled:opacity-50 min-w-[110px] appearance-none text-center ${statusLabels[lead.status]?.color || "text-slate-700"}`}
                                        >
                                           {Object.entries(statusLabels).filter(([val]) => val !== "9-sinflar").map(([val, info]) => {
                                             return <option key={val} value={val}>{info.label}</option>
                                           })}
                                        </select>
                                      );
                                    })()}
                                    <span className="text-[10px] font-bold text-amber-600 whitespace-nowrap">
                                      ({daysAgo || 1} kun o'tdi)
                                    </span>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                   {(() => {
                                     const isOwner = lead.operatorId === user?.uid;
                                     const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                                     const canEdit = isOwner || isAdmin;
                                     
                                     return (
                                       <button 
                                         onClick={() => {
                                           setShowCommentModal(lead);
                                           setCommentText(lead.comment || "");
                                         }}
                                         disabled={!canEdit}
                                         className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all disabled:opacity-50 ${lead.comment ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                                         title={lead.comment || "Izoh qoldirish"}
                                       >
                                         <MessageCircle className="w-4 h-4" />
                                       </button>
                                     );
                                   })()}
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <div className="flex items-center gap-1.5 justify-end">
                                    {(() => {
                                      const isOwner = lead.operatorId === user?.uid;
                                      const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                                      const hasAccess = isOwner || isAdmin;
                                      
                                      if (!hasAccess && !isAdminEmail) return null;
                                      
                                      return (
                                        <div className="relative inline-block text-left">
                                          <button 
                                             onClick={(e) => {
                                               e.stopPropagation();
                                               setOpenMenuId(openMenuId === lead.id ? null : lead.id);
                                             }}
                                             className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-all border border-transparent hover:border-slate-200"
                                          >
                                             <MoreVertical className="w-4 h-4" />
                                          </button>
                                          {openMenuId === lead.id && (
                                            <div className="absolute right-0 top-8 bg-white border border-slate-150 shadow-2xl rounded-2xl p-2 z-[60] min-w-[130px] text-left transition-all">
                                              <button 
                                                onClick={() => { setEditingLead(lead); setOpenMenuId(null); }}
                                                className="w-full text-left px-3 py-2 text-[10px] font-bold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-all flex items-center gap-2"
                                              >
                                                <Users className="w-3.5 h-3.5" />
                                                Tahrirlash
                                              </button>
                                              {isAdminEmail && (
                                                <button 
                                                  onClick={() => { setLeadToDelete(lead.id); setOpenMenuId(null); }}
                                                  className="w-full text-left px-3 py-2 text-[10px] font-bold text-red-500 hover:bg-red-50 rounded-xl transition-all flex items-center gap-2"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5" />
                                                  O'chirish
                                                </button>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })()}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-x-auto min-w-full mb-20">
                <table id="school-leads-table" className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/50 text-[10px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100">
                      <th className="px-2 py-4 w-10 text-center">#</th>
                      <th className="px-6 py-4">Lead Ismi</th>
                      <th className="px-6 py-4">Yoshi</th>
                      <th className="px-6 py-4">Kontakt</th>
                      <th className="px-6 py-4">Yo'nalish</th>
                      <th className="px-6 py-4">Kelgan vaqti</th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => setShowOperatorSelect(true)}>
                        <div className="flex items-center gap-2">
                          Mas'ul Operator
                          <Filter className={`w-3 h-3 ${operatorFilter ? themeText : 'text-slate-300'}`} />
                        </div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => setShowStatusSelectModal(true)}>
                        <div className="flex items-center gap-2">
                          Status {statusFilter ? `(${schoolLeadsForStatusCounts.filter(l => l.status === statusFilter).length})` : ""}
                          <Filter className={`w-3 h-3 ${statusFilter ? themeText : 'text-slate-300'}`} />
                        </div>
                      </th>
                      <th className="px-6 py-4">Izoh</th>
                      <th className="px-6 py-4 text-right">Amallar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {paginatedSchoolLeads.map((lead, idx) => {
                      const leadIndex = schoolLeads.findIndex(l => l.id === lead.id);
                      const leadNumber = leadIndex !== -1 ? schoolLeads.length - leadIndex : 0;
                      
                      return (
                        <tr id={`lead-row-${lead.id}`} key={lead.id} className="hover:bg-slate-50/50 transition-colors group">
                          <td className="px-2 py-5 text-center">
                            <span className="text-[10px] font-black text-slate-300 group-hover:text-amber-500 transition-colors tabular-nums">
                              #{leadNumber}
                            </span>
                          </td>
                          <td className="px-6 py-5">
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${statusLabels[lead.status].bg} ${statusLabels[lead.status].color}`}>
                                {lead.fullName?.[0] || 'L'}
                              </div>
                              <div>
                                 <p className="font-bold text-sm text-slate-700">{lead.fullName}</p>
                                 <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-600 border border-amber-200">
                                      Manba:
                                    </span>
                                    <p className="text-[10px] text-slate-400 truncate max-w-[120px] font-medium italic">{(lead.source || "Maktab Lead").replace('Maktab: ', '')}</p>
                                 </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-5">
                             <span className="text-xs text-slate-600">
                               {lead.age ? `${lead.age} yosh` : "---"}
                             </span>
                          </td>
                          <td className="px-6 py-5">
                            {(() => {
                              const isOwner = lead.operatorId === user?.uid;
                              const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                              const hasAccess = isOwner || isAdmin;
                              
                              return (
                                <div className="space-y-1 text-xs text-slate-600">
                                  {hasAccess ? (
                                    <a href={`tel:${lead.phone}`} className="flex items-center gap-2 hover:text-indigo-600 transition-colors group/tel">
                                      <Phone className="w-3 h-3 opacity-40 text-indigo-500 group-hover/tel:opacity-100" /> 
                                      <span className="font-bold">{lead.phone}</span>
                                    </a>
                                  ) : (
                                    <div className="flex items-center gap-2 text-slate-400 select-none cursor-not-allowed">
                                      <Phone className="w-3 h-3 opacity-40 text-slate-400" /> 
                                      <span className="font-bold">{lead.phone}</span>
                                    </div>
                                  )}
                                  <div className="text-[10px] text-slate-400 pl-5">{lead.address || "Manzil yo'q"}</div>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="px-6 py-5">
                             <span className="text-xs font-medium text-slate-600 px-2 py-1 bg-slate-100 rounded-md">
                               {lead.direction || "Yo'nalishsiz"}
                             </span>
                          </td>
                          <td className="px-6 py-5">
                             <div className="text-xs font-bold text-slate-500">
                               {lead.createdAt?.toDate ? formatUzbekDate(lead.createdAt.toDate()) : "---"}
                               <span className="block text-[10px] text-slate-400 font-medium">
                                 {lead.createdAt?.toDate ? lead.createdAt.toDate().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' }) : ""}
                               </span>
                             </div>
                          </td>
                          <td className="px-6 py-5">
                            {lead.operatorId ? (
                              <div className={`flex items-center gap-2 text-xs font-black ${themeText} ${themeClass === 'bg-orange-600' ? 'bg-orange-50' : 'bg-indigo-50'} px-3 py-2 rounded-xl border border-transparent max-w-[150px] uppercase tracking-tighter shrink-0`}>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span className="truncate">{lead.operatorName}</span>
                             </div>
                            ) : (
                              <button 
                                disabled={isUpdating === lead.id}
                                onClick={async () => {
                                  if(!user) return;
                                  await updateLeadInfo(lead.id, { 
                                    operatorId: user.uid, 
                                    operatorName: userProfile?.fullName || "Operator" 
                                  });
                                }}
                                className="w-full bg-indigo-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 active:scale-95 disabled:opacity-50"
                              >
                                {isUpdating === lead.id ? "Yuklanmoqda..." : "Qabul qilish"}
                              </button>
                            )}
                          </td>
                          <td className="px-6 py-5">
                            {(() => {
                              const isOwner = lead.operatorId === user?.uid;
                              const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                              const canEdit = isOwner || isAdmin;
                              
                              return (
                                <select 
                                   disabled={isUpdating === lead.id || !canEdit}
                                   value={lead.status}
                                   onChange={(e) => updateLeadStatus(lead.id, e.target.value as Lead["status"])}
                                   className={`text-[9px] font-black uppercase rounded-lg px-2 py-1.5 bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-100 outline-none cursor-pointer transition-all shadow-sm disabled:opacity-50 min-w-[110px] appearance-none text-center ${statusLabels[lead.status].color}`}
                                 >
                                    {Object.entries(statusLabels).map(([val, info]) => (
                                      <option key={val} value={val}>{info.label}</option>
                                    ))}
                                 </select>
                              );
                            })()}
                          </td>
                          <td className="px-6 py-5">
                             {(() => {
                               const isOwner = lead.operatorId === user?.uid;
                               const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                               const canEdit = isOwner || isAdmin;
                               
                               return (
                                 <button 
                                    onClick={() => {
                                      setShowCommentModal(lead);
                                      setCommentText(lead.comment || "");
                                    }}
                                    disabled={!canEdit}
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all disabled:opacity-50 ${lead.comment ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                                    title={lead.comment || "Izoh qoldirish"}
                                 >
                                    <MessageCircle className="w-4 h-4" />
                                 </button>
                               );
                             })()}
                          </td>
                          <td className="px-6 py-5 text-right relative">
                            {(() => {
                              const isOwner = lead.operatorId === user?.uid;
                              const isAdmin = userProfile?.role === 'admin' || isAdminEmail;
                              const hasAccess = isOwner || isAdmin;
                              
                              if (!hasAccess && !isAdminEmail) return <div className="text-slate-300 pr-3">-</div>;
                              
                              return (
                                <div className="relative inline-block text-left">
                                  <button 
                                     onClick={(e) => {
                                       e.stopPropagation();
                                       setOpenMenuId(openMenuId === lead.id ? null : lead.id);
                                     }}
                                     className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-all border border-transparent hover:border-slate-200"
                                  >
                                     <MoreVertical className="w-4 h-4" />
                                  </button>
                                  
                                  {openMenuId === lead.id && (
                                    <div className="absolute right-0 top-10 bg-white border border-slate-100 shadow-2xl rounded-2xl p-2 z-[60] min-w-[140px] transition-all animate-in fade-in slide-in-from-top-2">
                                      <button 
                                        onClick={() => { setEditingLead(lead); setOpenMenuId(null); }}
                                        className="w-full text-left px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-all flex items-center gap-2"
                                      >
                                        <Users className="w-3.5 h-3.5" />
                                        Tahrirlash
                                      </button>
                                      {(userProfile?.role === 'admin' || userProfile?.role === 'manager' || isAdminEmail) && (
                                        <button 
                                          onClick={() => { setLeadToDelete(lead.id); setOpenMenuId(null); }}
                                          className="w-full text-left px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-50 rounded-xl transition-all flex items-center gap-2"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          O'chirish
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {schoolFilteredLeads.length === 0 && (
                  <div className="p-20 text-center">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mx-auto mb-4">
                       <Database className="w-8 h-8" />
                    </div>
                    <p className="text-slate-400 font-bold uppercase text-xs tracking-widest">Maktab leadlari topilmadi.</p>
                  </div>
                )}
              </div>

              {renderPagination(schoolLeadsPage, totalSchoolLeadsPages, setSchoolLeadsPage)}

              {/* Bulk Upload Modal integrated here */}
              <AnimatePresence>
                {showBulkUploadModal && (
                  <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[200] flex items-center justify-center p-4">
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[3rem] w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
                      <div className="p-8 border-b border-slate-100 flex items-center justify-between">
                        <div>
                          <h2 className="text-xl font-black text-slate-900">Ommaviy yuklash tasdiqlash</h2>
                          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">{bulkLeads.length} ta yangi lead topildi</p>
                        </div>
                        <button onClick={() => !isBulkUploading && setShowBulkUploadModal(false)} className="p-2 hover:bg-slate-100 rounded-full">
                          <XCircle className="w-6 h-6 text-slate-300" />
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        {isBulkUploading ? (
                          <div className="flex flex-col items-center justify-center py-10 space-y-4">
                             <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                             <p className="text-sm font-bold text-slate-600">Leadlar import qilinmoqda...</p>
                             <div className="w-full max-w-xs h-2 bg-slate-100 rounded-full overflow-hidden">
                               <div 
                                 className="h-full bg-indigo-500 transition-all duration-300" 
                                 style={{ width: `${(bulkUploadStatus?.done || 0) / (bulkUploadStatus?.total || 1) * 100}%` }}
                               ></div>
                             </div>
                             <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                               {bulkUploadStatus?.done} / {bulkUploadStatus?.total}
                             </p>
                             {bulkUploadStatus?.error && (
                               <p className="text-red-500 text-xs font-bold mt-4">Xatolik: {bulkUploadStatus.error}</p>
                             )}
                          </div>
                        ) : bulkUploadStatus?.done === bulkUploadStatus?.total && bulkUploadStatus?.total > 0 ? (
                          <div className="flex flex-col items-center justify-center py-10 space-y-4">
                             <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center text-white scale-110 shadow-xl shadow-emerald-500/20">
                               <CheckCircle2 className="w-10 h-10" />
                             </div>
                             <p className="text-xl font-black text-slate-900">Muvaffaqiyatli yakunlandi!</p>
                             <p className="text-sm text-slate-500">Barcha leadlar CRM bazasiga saqlandi.</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <p className="text-xs text-slate-500 bg-amber-50 p-4 rounded-2xl border border-amber-100 leading-relaxed">
                              Diqqat! CSV faylida <b>fullName</b>, <b>phone</b>, <b>address</b>, <b>age</b> va <b>maktab</b> ustunlari bo'lishi tavsiya etiladi.
                            </p>
                            <div className="divide-y divide-slate-50 border border-slate-50 rounded-2xl overflow-hidden">
                               {bulkLeads.slice(0, 5).map((l, i) => (
                                 <div key={i} className="p-4 bg-slate-50/30 flex justify-between items-center">
                                   <div>
                                      <p className="text-xs font-bold text-slate-900">{l.fullName || 'Nomsiz'}</p>
                                      <p className="text-[10px] text-slate-400">{l.phone || "Telefon yo'q"}</p>
                                   </div>
                                   <span className="text-[10px] font-black text-indigo-500 italic uppercase">Source: {l.source}</span>
                                 </div>
                               ))}
                               {bulkLeads.length > 5 && (
                                 <div className="p-4 text-center text-[10px] font-black uppercase text-indigo-500 tracking-widest bg-indigo-50/30">
                                   Yana {bulkLeads.length - 5} ta qator...
                                 </div>
                               )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
                        <button 
                          onClick={() => setShowBulkUploadModal(false)}
                          disabled={isBulkUploading}
                          className="px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-100 transition-all disabled:opacity-50"
                        >
                          Bekor qilish
                        </button>
                        {!bulkUploadStatus?.done && (
                          <button 
                            onClick={handleBulkImport}
                            disabled={isBulkUploading}
                            className="px-8 py-3 bg-slate-900 text-white rounded-xl font-black uppercase tracking-widest text-[10px] hover:bg-black transition-all shadow-xl shadow-slate-200 active:scale-95 disabled:opacity-50"
                          >
                            Importni boshlash
                          </button>
                        )}
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {activeView === 'staff' && (
            <motion.div 
               key="staff"
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               className="p-8 h-full overflow-y-auto"
            >
              <header className="mb-10 flex items-center justify-between">
                <div>
                  <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Jamoa Ro'yxati</h1>
                  <p className="text-slate-500 mt-1">CRM tizimidagi barcha faol operatorlar va mutaxassislar.</p>
                </div>
                {isAdminEmail && (
                  <button 
                    onClick={() => setShowAddStaff(true)}
                    className={`${themeClass} text-white px-6 py-3 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center gap-2 ${themeHover} transition-all shadow-xl shadow-slate-100 active:scale-95`}
                  >
                    <UserPlus className="w-4 h-4" />
                    Xodim qo'shish
                  </button>
                )}
              </header>



              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-x-auto min-w-full">
                <table className="w-full text-left">
                   <thead>
                    <tr className="bg-slate-50/50 text-[10px] uppercase font-black tracking-widest text-slate-400 border-b border-slate-100">
                       <th className="px-8 py-5">Xodim</th>
                       <th className="px-8 py-5">Kontakt</th>
                        <th className="px-8 py-5">Lavozim</th>
                       <th className="px-8 py-5">Yoshi</th>
                       <th className="px-8 py-5">Manzil</th>
                    </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-50 text-sm">
                    {processedOperators.map(op => (
                      <tr key={op.id} className="hover:bg-slate-50/30 transition-all">
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-4">
                             <div className={`w-10 h-10 ${themeClass === 'bg-orange-600' ? 'bg-orange-50' : 'bg-indigo-50'} rounded-xl flex items-center justify-center ${themeText} font-black`}>
                                {op.name[0]}
                             </div>
                             <p className="font-bold text-slate-800">{op.name}</p>
                          </div>
                        </td>
                        <td className="px-8 py-5">
                            <a href={`tel:${op.phone}`} className={`text-xs font-bold text-slate-600 hover:${themeText} transition-colors flex items-center gap-2`}>
                              <Phone className="w-3 h-3 opacity-40" />
                              {op.phone || "---"}
                            </a>
                        </td>
                        <td className="px-8 py-5">
                           <span className="px-3 py-1 bg-slate-100 rounded-lg text-[9px] font-black uppercase text-slate-500 tracking-tighter">
                             {op.role || "Operator"}
                           </span>
                        </td>
                        <td className="px-8 py-5 font-medium text-slate-600">
                          {op.age || (op as any).dob ? `${calculateAge(op.age || (op as any).dob)} yosh` : "---"}
                        </td>
                        <td className="px-8 py-5 text-slate-500 italic max-w-[200px] truncate">{op.address || "---"}</td>
                      </tr>
                    ))}
                   </tbody>
                </table>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Edit/Add Lead Modal */}
        <AnimatePresence>
          {(showAddLead || editingLead) && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md p-10"
              >
                <h2 className="text-2xl font-black mb-8">{editingLead ? "Leadni Tahrirlash" : "Yangi Lead Qo'shish"}</h2>
                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Ism Sharif</label>
                    <input 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none"
                      placeholder="Ism..."
                      value={editingLead ? editingLead.fullName : newLead.fullName}
                      onChange={e => {
                        if(editingLead) setEditingLead({...editingLead, fullName: e.target.value});
                        else setNewLead({...newLead, fullName: e.target.value});
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Telefon</label>
                    <input 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none"
                      placeholder="+998..."
                      value={editingLead ? editingLead.phone : newLead.phone}
                      onChange={e => {
                        if(editingLead) setEditingLead({...editingLead, phone: e.target.value});
                        else setNewLead({...newLead, phone: e.target.value});
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Manzil</label>
                    <input 
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none"
                      placeholder="Manzil..."
                      value={editingLead ? (editingLead.address || "") : newLead.address}
                      onChange={e => {
                        if(editingLead) setEditingLead({...editingLead, address: e.target.value});
                        else setNewLead({...newLead, address: e.target.value});
                      }}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Yo'nalish</label>
                    <select
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none appearance-none"
                      value={editingLead ? (editingLead.direction || "") : newLead.direction}
                      onChange={e => {
                        if(editingLead) setEditingLead({...editingLead, direction: e.target.value});
                        else setNewLead({...newLead, direction: e.target.value});
                      }}
                    >
                      <option value="">Tanlang...</option>
                      <option value="Hamshiralik">Hamshiralik</option>
                      <option value="Feldsherlik">Feldsherlik</option>
                      <option value="Stomatologiya">Stomatologiya</option>
                      <option value="Farmaseftika">Farmaseftika</option>
                    </select>
                  </div>
                  {activeBusinessId !== 'shahrisabz' && (
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Sertifikat (Certified)</label>
                      <select
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none appearance-none"
                        value={editingLead ? (editingLead.certified || "") : newLead.certified}
                        onChange={e => {
                          if(editingLead) setEditingLead({...editingLead, certified: e.target.value});
                          else setNewLead({...newLead, certified: e.target.value});
                        }}
                      >
                        <option value="">Tanlang...</option>
                        <option value="Ha">Ha</option>
                        <option value="Yo'q">Yo'q</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Qayerdan (Manba)</label>
                    <select
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none appearance-none"
                      value={editingLead ? (editingLead.source || "") : newLead.source}
                      onChange={e => {
                        if(editingLead) setEditingLead({...editingLead, source: e.target.value});
                        else setNewLead({...newLead, source: e.target.value});
                      }}
                    >
                      <option value="Manual">Tanlang...</option>
                      <option value="Telegram dm">Telegram dm</option>
                      <option value="Instagram dm">Instagram dm</option>
                      <option value="Filyer">Filyer</option>
                      <option value="Banner">Banner</option>
                      <option value="Tanish bilish">Tanish bilish</option>
                      <option value="Maktablar">Maktablar</option>
                      <option value="Facebook ads (ig)">Facebook ads (ig)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 ml-1">Yoshi</label>
                    <input 
                      type="number"
                      className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3.5 text-sm focus:ring-2 focus:ring-indigo-100 outline-none"
                      value={editingLead ? (editingLead.age || "") : newLead.age}
                      onChange={e => {
                        if(editingLead) setEditingLead({...editingLead, age: e.target.value});
                        else setNewLead({...newLead, age: e.target.value});
                      }}
                    />
                  </div>
                </div>
                <div className="flex gap-4 mt-10">
                  <button onClick={() => { setShowAddLead(false); setEditingLead(null); }} className="flex-1 py-4 text-sm font-bold text-slate-400 hover:bg-slate-50 rounded-2xl transition-all font-black uppercase tracking-widest">Bekor qilish</button>
                  <button 
                    disabled={isUpdating === (editingLead?.id || 'new')}
                    onClick={async () => {
                      const normalizePhone = (p: string) => {
                        let cl = String(p).replace(/\D/g, '');
                        if (cl.startsWith('998') && cl.length > 9) cl = cl.substring(3);
                        return cl;
                      };

                      if(editingLead) {
                        const cleanedLead = { ...editingLead, phone: normalizePhone(editingLead.phone) };
                        await updateLeadInfo(editingLead.id, cleanedLead);
                        setEditingLead(null);
                      } else {
                        if(!newLead.fullName) return;
                        setIsUpdating('new');
                        try {
                          const cleanedPhone = normalizePhone(newLead.phone);
                          const op = processedOperators.find(o => o.id === newLead.operatorId);
                          const token = await auth.currentUser?.getIdToken();
                          const response = await fetch('/api/leads', {
                             method: 'POST',
                             headers: {
                               'Content-Type': 'application/json',
                               'Authorization': `Bearer ${token}`
                             },
                             body: JSON.stringify({
                               ...newLead, 
                               phone: cleanedPhone, 
                               operatorName: op?.name || "Tayinlanmagan", 
                               businessId: activeBusinessId,
                               isSchool: activeView === 'school_leads'
                             })
                          });
                          if (!response.ok) throw new Error("Lead qo'shib bo'lmadi");
                          setShowAddLead(false);
                          setNewLead({ fullName: "", phone: "", address: "", age: "", direction: "", certified: "", operatorId: "", source: "Manual", businessId: "" });
                        } catch (err: any) {
                          alert(err.message);
                        } finally {
                          setIsUpdating(null);
                        }
                      }
                    }}
                    className="flex-1 py-4 bg-slate-900 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-black transition-all shadow-xl shadow-slate-900/10 active:scale-95 disabled:opacity-50"
                  >
                    {isUpdating === (editingLead?.id || 'new') ? "Saqlanmoqda..." : "Saqlash"}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function NavItem({ active, onClick, icon, label, badge, activeColor }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; badge?: number; activeColor: string }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all relative group ${active ? `${activeColor} text-white shadow-lg` : 'text-slate-400 hover:bg-slate-800/50'}`}
    >
      <div className={active ? 'text-white' : 'group-hover:text-slate-200 transition-colors'}>{icon}</div>
      <span className="hidden lg:block text-sm font-bold tracking-wide">{label}</span>
      {badge !== undefined && (
        <span className={`absolute right-4 px-1.5 py-0.5 rounded-lg text-[9px] font-black ${active ? 'bg-white text-slate-900' : 'bg-slate-800 text-slate-400'}`}>
          {badge}
        </span>
      )}
      {active && <div className="absolute left-0 w-1 h-6 bg-white/50 rounded-r-full"></div>}
    </button>
  );
}

function StatsCard({ title, value, color, icon, trend }: { title: string; value: number | string; color: string; icon?: React.ReactNode; trend?: string }) {
  return (
    <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden relative group hover:shadow-lg transition-all hover:-translate-y-1">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-3 rounded-2xl ${color} shadow-lg shadow-indigo-200/20`}>
           {icon || <Users className="w-5 h-5 text-white" />}
        </div>
        {trend && (
          <span className="text-[10px] font-black text-emerald-500 bg-emerald-50 px-2 py-1 rounded-lg uppercase tracking-tighter">
            {trend}
          </span>
        )}
      </div>
      <div>
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{title}</p>
        <p className="text-3xl font-black text-slate-900 tracking-tight">{value}</p>
      </div>
    </div>
  );
}

