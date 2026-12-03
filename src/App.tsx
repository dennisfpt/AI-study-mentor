import React, { useState, useEffect, useRef } from 'react';
import {
  Compass,
  MessageSquare,
  BookOpen,
  TrendingUp,
  Home as HomeIcon,
  Camera,
  CheckCircle2,
  Sparkles,
  Flame,
  Send,
  ArrowRight,
  Mic,
  Check,
  AlertTriangle,
  Smartphone,
  Laptop,
  RotateCcw,
  StopCircle,
  Award,
  Play,
  Calculator,
  Atom,
  FlaskConical,
  Leaf,
  Globe,
  MapPin,
  Monitor,
  Code2,
  BarChart3,
  Languages,
  Stethoscope,
  Settings,
  Palette,
  MoreHorizontal,
  Bell,
  ChevronLeft,
  Download,
  FileText,
  ExternalLink,
  Search,
  ImagePlus,
  User,
  UserPlus,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Zap,
  GraduationCap,
  LogOut,
  Target,
  Trophy,
} from 'lucide-react';
import { MathRenderer } from './components/MathRenderer';

type Screen =
  | 'Auth'
  | 'Home'
  | 'Profile'
  | 'Ask'
  | 'Solution'
  | 'Chat'
  | 'Quiz'
  | 'Library'
  | 'Progress'
  | 'Roadmap'
  | 'Lesson'
  | 'Result';

type ModelMode = 'fast' | 'general' | 'complex';
type MentorRole = 'mentor' | 'socratic' | 'examiner';

export interface QuizQuestion {
  id: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  difficultyLabel?: string;
  levelBadge?: string;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
  xpReward?: number;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

interface RoadmapStepItem {
  step: number;
  title: string;
  sub: string;
  status: 'done' | 'current' | 'upcoming';
  lessonTopic: string;
  summary: string;
  formula: string;
  miniExercise: {
    question: string;
    options: string[];
    correct: number;
    explanation: string;
  };
}

interface SolvedResultData {
  problemStatement: string;
  finalAnswer: string;
  steps: string[];
  eli5Explanation: string;
  quickTip: string;
  commonMistake: string;
}

interface PdfBookItem {
  fileName: string;
  title: string;
  url: string;
  sizeMb: string;
}

interface PersistedAccountState {
  isDemo: boolean;
  totalXp: number;
  streakDays: number;
  quizzesTakenCount: number;
  totalCorrectAnswers: number;
  totalQuestionsAnswered: number;
  activeSubject: string;
  customSubjectInput: string;
  chatMessages: ChatMessage[];
  roadmapSteps: RoadmapStepItem[];
  selectedLessonStep: number;
  booksReadCount: number;
}

const DEFAULT_GEMINI_API_KEY = '';
const DEMO_ACCOUNT = {
  name: 'Dennis',
  email: 'dennis@studymentor.vn',
  password: 'Dennis@123',
};
const ACCOUNT_STORAGE_PREFIX = 'learning_gps_account_v1_';

function buildFallbackRoadmap(topic: string, isDemo = false): RoadmapStepItem[] {
  const cleanTopic = topic.trim() || 'Core Subject';
  return [
    {
      step: 1,
      title: `${cleanTopic}: Core Concepts & Foundations`,
      sub: `Essential terminology, key principles, and first steps in ${cleanTopic}`,
      status: isDemo ? 'done' : 'current',
      lessonTopic: `${cleanTopic} Foundations`,
      summary: `Start with the foundational concepts of ${cleanTopic}, understand how key pieces fit together, and walk through simple examples.`,
      formula: `${cleanTopic} Basics -> Core Principles -> First Example`,
      miniExercise: {
        question: `What should you focus on first when starting ${cleanTopic}?`,
        options: [
          `Core terms and basic principles of ${cleanTopic}`,
          'Skipping straight to complex edge cases',
          'Memorizing without understanding',
          'Avoiding practice tasks',
        ],
        correct: 0,
        explanation: `Mastering basic concepts in ${cleanTopic} makes later stages much easier.`,
      },
    },
    {
      step: 2,
      title: `${cleanTopic}: Guided Practice & Frameworks`,
      sub: `Apply step-by-step methods on practical ${cleanTopic} scenarios`,
      status: isDemo ? 'current' : 'upcoming',
      lessonTopic: `${cleanTopic} Guided Practice`,
      summary: `Practice structured workflows for ${cleanTopic} using clear step-by-step checklists and real examples.`,
      formula: `Identify Goal -> Apply ${cleanTopic} Method -> Check Output`,
      miniExercise: {
        question: `How do you build reliable skill in ${cleanTopic}?`,
        options: [
          `Complete small guided exercises for ${cleanTopic}`,
          'Only read theory passively',
          'Guess answers without checking',
          'Stop after one example',
        ],
        correct: 0,
        explanation: 'Guided practice turns theory into repeatable skill.',
      },
    },
    {
      step: 3,
      title: `${cleanTopic}: Common Pitfalls & Problem Solving`,
      sub: `Avoid frequent errors and handle tricky cases in ${cleanTopic}`,
      status: 'upcoming',
      lessonTopic: `${cleanTopic} Problem Solving`,
      summary: `Identify common mistakes in ${cleanTopic}, learn how to diagnose errors quickly, and solve varied practice questions.`,
      formula: `Spot Mistake -> Fix Root Cause -> Retry Similar Case`,
      miniExercise: {
        question: `Why track mistakes when studying ${cleanTopic}?`,
        options: [
          `To prevent repeating common errors in ${cleanTopic}`,
          'To make notes longer',
          'It has no purpose',
          'Only for testing',
        ],
        correct: 0,
        explanation: 'Catching recurring mistakes early speeds up progress.',
      },
    },
    {
      step: 4,
      title: `${cleanTopic}: Mini Project & Mastery Review`,
      sub: `Combine everything into a complete ${cleanTopic} task`,
      status: 'upcoming',
      lessonTopic: `${cleanTopic} Real Application`,
      summary: `Apply all stages of ${cleanTopic} to an end-to-end practical exercise or review set and summarize key takeaways.`,
      formula: `Foundations + Practice + Review = ${cleanTopic} Readiness`,
      miniExercise: {
        question: `What best confirms you can apply ${cleanTopic}?`,
        options: [
          `Completing a practical ${cleanTopic} task and explaining it clearly`,
          'Reading the summary once',
          'Skipping review',
          'Relying only on hints',
        ],
        correct: 0,
        explanation: 'Applying knowledge to a full task verifies real understanding.',
      },
    },
  ];
}

function createDemoAccountState(): PersistedAccountState {
  return {
    isDemo: true,
    totalXp: 180,
    streakDays: 4,
    quizzesTakenCount: 1,
    totalCorrectAnswers: 3,
    totalQuestionsAnswered: 4,
    activeSubject: 'Programming',
    customSubjectInput: 'Full-stack from 0',
    chatMessages: [
      {
        id: 'demo-u-1',
        role: 'user',
        text: 'Explain 4-Layer Clean Architecture and Dependency Injection in ASP.NET Core',
        timestamp: '09:15',
      },
      {
        id: 'demo-ai-1',
        role: 'model',
        text: 'In a 4-layer design (**Domain**, **Application**, **Infrastructure**, **API**), dependencies point inward toward **Domain** and **Application**. Registering interfaces with `AddScoped` / `AddSingleton` in DI keeps business logic decoupled from database and HTTP details.',
        timestamp: '09:15',
      },
    ],
    roadmapSteps: buildFallbackRoadmap('Programming', true),
    selectedLessonStep: 2,
    booksReadCount: 1,
  };
}

function createFreshAccountState(): PersistedAccountState {
  return {
    isDemo: false,
    totalXp: 0,
    streakDays: 0,
    quizzesTakenCount: 0,
    totalCorrectAnswers: 0,
    totalQuestionsAnswered: 0,
    activeSubject: 'Programming',
    customSubjectInput: '',
    chatMessages: [],
    roadmapSteps: buildFallbackRoadmap('Programming', false),
    selectedLessonStep: 1,
    booksReadCount: 0,
  };
}

function normalizeAccountKey(emailOrId: string): string {
  return `${ACCOUNT_STORAGE_PREFIX}${emailOrId.trim().toLowerCase()}`;
}

function readPersistedAccountState(emailOrId: string, isDemo: boolean): PersistedAccountState {
  if (!emailOrId.trim()) {
    return isDemo ? createDemoAccountState() : createFreshAccountState();
  }
  const key = normalizeAccountKey(emailOrId);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAccountState>;
      const base = isDemo ? createDemoAccountState() : createFreshAccountState();
      return {
        ...base,
        ...parsed,
        isDemo,
        chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : base.chatMessages,
        roadmapSteps:
          Array.isArray(parsed.roadmapSteps) && parsed.roadmapSteps.length > 0
            ? parsed.roadmapSteps
            : base.roadmapSteps,
      };
    }
  } catch {
    // Ignore storage parse error
  }
  const initial = isDemo ? createDemoAccountState() : createFreshAccountState();
  try {
    localStorage.setItem(key, JSON.stringify(initial));
  } catch {
    // Ignore quota error
  }
  return initial;
}

const UI_TEXT = {
  brandSub: 'Unlimited Learning • Explore Knowledge',
  heroHeadline: 'Your intelligent multi-subject learning companion!',
  heroSubline:
    'Learn any subject, anytime, anywhere with AI Mentor – personalized roadmaps built for your goals.',
  feat1Title: 'Multi-Subject',
  feat1Sub: 'Math, Physics, IT...',
  feat2Title: 'Personalized',
  feat2Sub: 'Custom roadmap',
  feat3Title: 'Track Progress',
  feat3Sub: 'Clear stats',
  feat4Title: 'Learn Anytime',
  feat4Sub: 'Anywhere',
  tabLogin: 'Sign In',
  tabRegister: 'Sign Up',
  loginIdentifierPlaceholder: 'Email or username',
  fullNamePlaceholder: 'Your full name',
  emailPlaceholder: 'Your email (name@example.com)',
  passPlaceholder: 'Password',
  confirmPassPlaceholder: 'Confirm password',
  rememberMe: 'Remember me',
  forgotPass: 'Forgot password?',
  submitLogin: 'Sign In',
  submitReg: 'Create Account',
  orContinueWith: 'Or continue with',
  noAccountBannerTitle: 'No account yet?',
  noAccountBannerSub: 'Sign up now to experience AI Learning!',
  hasAccountBannerTitle: 'Already have an account?',
  hasAccountBannerSub: 'Sign in now to continue your roadmap!',
  sloganBottom: 'Learn Smart • Shape Your Future!',
  fullName: 'Your Full Name',
  emailLabel: 'Your Email',
  profileTitle: 'Learner Profile',
  profileSub: 'Account details & learning stats',
  saveAndHome: 'Save & Back to Home',
  logoutBtn: 'Sign Out',
  startNow: 'Start Learning Now',
  todayPts: 'Today',
  streak: 'Streak',
  days: 'days',
  yourProgress: 'Progress',
  exploreSubjects: 'Explore Subjects',
  customSubBtn: '+ Custom Subject →',
  customSubPlaceholder: 'e.g., Japanese N5, ASP.NET Core, IELTS...',
  drawMapBtn: 'Build Map',
  mentorCardSub:
    'Ask anything, study directly from PDF books, or build personalized GPS roadmaps!',
  chatWithAi: 'Chat with AI →',
  tileMap: 'GPS Map',
  tileBooks: 'PDF Books',
  tileQuiz: 'Quiz Lab',
  tileProgress: 'Progress',
  askAiTitle: 'AI Mentor Chat',
  selectedSub: 'Active Subject',
  modes: ['General Chat', 'Solve Problem', 'Deep Analysis', 'Study Tips'],
  emptyChatTitle: 'No messages yet',
  emptyChatDesc:
    'Pick a quick prompt below or type your first question to start learning with AI Mentor!',
  quickHints: 'Quick Start Prompts',
  chatPlaceholder: 'Ask a question or paste an image (Ctrl+V)...',
  btnSnap: 'Camera',
  btnGallery: 'Upload',
  btnBooks: 'PDF Books',
  btnClear: 'Clear',
  solveTitle: 'Problem Solver',
  solveSub: 'Snap a photo, paste image (Ctrl+V), or enter a question for AI solutions',
  uploadTitle: 'Take a photo or upload problem image',
  uploadHint: 'Supports JPG, PNG, WEBP or paste screenshot with Ctrl + V',
  solveInputPlaceholder: 'Type your problem or photo note here...',
  solveBtn: 'Solve',
  solvingBtn: 'Solving...',
  emptySolveTitle: 'No solutions yet',
  emptySolveDesc:
    'Snap a photo of your homework, paste an image, or enter a question above and tap "Solve".',
  detailSolution: 'Step-by-Step Solution',
  stepsCount: 'steps',
  viewFullSteps: 'View all steps & exam tips ↓',
  helpful: '👍 Helpful',
  notHelpful: '👎 Needs work',
  practiceQuiz: '🎯 Take Quiz',
  quizSub: 'Test your knowledge',
  challengeTitle: 'Ready for a Challenge?',
  challengeDesc:
    'Select any subject below or tap generate to start your very first quiz!',
  genQuizBtn: 'Generate AI Quiz →',
  popularTopics: 'Choose Subject for Quiz',
  seeAll: 'See all →',
  emptyQuizNotice:
    'No quiz generated yet. Tap a subject above to generate your first adaptive quiz!',
  quickHintBtn: '💡 Quick Hint',
  nextQ: 'Next Question →',
  seeResult: 'See Results',
  totalPts: 'Total Points',
  accuracy: 'Accuracy',
  gpsTitle: 'Learning GPS Roadmap',
  emptyMapTitle: 'Your GPS Roadmap is empty',
  emptyMapDesc:
    'Enter any subject or skill you want to master above and tap "Build Map" to generate your step-by-step path!',
  libraryTitle: 'PDF Textbook Library',
  librarySub: 'Read directly or study with AI from your local textbooks',
  searchBookPlaceholder: 'Search books (Python, Kotlin, IELTS, Algorithms...)...',
  openPdfBtn: 'Open PDF',
  askBookBtn: 'Study with AI',
  emptyBooksTitle: 'No PDF books found',
  emptyBooksDesc:
    'Place your .pdf files inside public/books/ in the project folder and refresh.',
  bookAiResultTitle: 'AI Study Guide from Textbook:',
  emptyProgressTitle: 'No progress data yet',
  emptyProgressDesc:
    'Complete your first lesson, read a PDF book, or take a quiz to start tracking your learning statistics!',
  navHome: 'Home',
  navChat: 'AI Chat',
  navSolve: 'Solver',
  navMap: 'Roadmap',
  navBooks: 'Books',
  installPwa: 'Install App on Phone',
  updateTitle: 'New version available!',
  updateDesc: 'Apply the latest update without reinstalling.',
  updateBtn: 'Update App',
};

const ALL_SUBJECTS = [
  {
    name: 'Mathematics',
    icon: Calculator,
    color: 'text-sky-400',
    prompt: 'Solve the quadratic equation: x^2 - 5x + 6 = 0',
  },
  {
    name: 'Physics',
    icon: Atom,
    color: 'text-cyan-400',
    prompt: 'Calculate max velocity of simple harmonic motion with A = 4cm, ω = 5 rad/s',
  },
  {
    name: 'Chemistry',
    icon: FlaskConical,
    color: 'text-teal-400',
    prompt: 'Balance the redox equation: Fe + HNO3 -> Fe(NO3)3 + NO + H2O',
  },
  {
    name: 'Biology',
    icon: Leaf,
    color: 'text-emerald-400',
    prompt: 'Compare mitosis and meiosis in eukaryotic cells',
  },
  {
    name: 'Literature',
    icon: BookOpen,
    color: 'text-indigo-400',
    prompt: 'Analyze narrative conflict and character development',
  },
  {
    name: 'History',
    icon: Globe,
    color: 'text-blue-400',
    prompt: 'Summarize the historical impact of the Industrial Revolution',
  },
  {
    name: 'Geography',
    icon: MapPin,
    color: 'text-cyan-300',
    prompt: 'Analyze coastal economic advantages and maritime trade',
  },
  {
    name: 'IT & Network',
    icon: Monitor,
    color: 'text-sky-300',
    prompt: 'Explain the 7-layer OSI model and TCP vs UDP',
  },
  {
    name: 'Programming',
    icon: Code2,
    color: 'text-blue-300',
    prompt: 'Explain 4-Layer Clean Architecture and Dependency Injection in ASP.NET Core',
  },
  {
    name: 'Economics',
    icon: BarChart3,
    color: 'text-emerald-300',
    prompt: 'Distinguish demand-pull inflation from cost-push inflation',
  },
  {
    name: 'Languages',
    icon: Languages,
    color: 'text-violet-400',
    prompt: 'Explain Present Perfect vs Past Simple with 3 practical examples',
  },
  {
    name: 'Medicine',
    icon: Stethoscope,
    color: 'text-rose-400',
    prompt: 'Explain the mechanism of action of antipyretic analgesics',
  },
  {
    name: 'Engineering',
    icon: Settings,
    color: 'text-amber-400',
    prompt: 'Working principle of stepper motor control using ESP32',
  },
  {
    name: 'Design & Art',
    icon: Palette,
    color: 'text-pink-400',
    prompt: 'Color contrast and visual hierarchy principles in modern UI/UX',
  },
  {
    name: 'Custom',
    icon: MoreHorizontal,
    color: 'text-slate-300',
    prompt: 'Create an effective self-study plan',
  },
];

export default function App() {
  const t = UI_TEXT;

  const [currentScreen, setCurrentScreen] = useState<Screen>('Auth');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [deviceFrame, setDeviceFrame] = useState<'mobile' | 'responsive'>('mobile');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [hasUpdateAvailable, setHasUpdateAvailable] = useState<boolean>(false);

  const buildAiHeaders = (): Record<string, string> => {
    const cleanKey = DEFAULT_GEMINI_API_KEY.trim();
    return {
      'Content-Type': 'application/json',
      ...(cleanKey ? { 'x-gemini-api-key': cleanKey } : {}),
    };
  };

  const [userName, setUserName] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userPassword, setUserPassword] = useState<string>('');
  const [userConfirmPassword, setUserConfirmPassword] = useState<string>('');
  const [isDemoAccount, setIsDemoAccount] = useState<boolean>(false);

  const [totalXp, setTotalXp] = useState<number>(0);
  const [streakDays, setStreakDays] = useState<number>(0);
  const [quizzesTakenCount, setQuizzesTakenCount] = useState<number>(0);
  const [totalCorrectAnswers, setTotalCorrectAnswers] = useState<number>(0);
  const [totalQuestionsAnswered, setTotalQuestionsAnswered] = useState<number>(0);
  const [booksReadCount, setBooksReadCount] = useState<number>(0);

  const [activeSubject, setActiveSubject] = useState<string>('Programming');
  const [customSubjectInput, setCustomSubjectInput] = useState<string>('');
  const [showCustomSubjectModal, setShowCustomSubjectModal] = useState<boolean>(false);
  const [roadmapNotice, setRoadmapNotice] = useState<string | null>(null);

  const [chatRole, setChatRole] = useState<MentorRole>('mentor');
  const [chatMode, setChatMode] = useState<ModelMode>('general');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [askDetailed, setAskDetailed] = useState(true);
  const [askInput, setAskInput] = useState('');
  const [selectedImage, setSelectedImage] = useState<{
    previewUrl: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [solvedData, setSolvedData] = useState<SolvedResultData | null>(null);

  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState<boolean>(false);
  const [roadmapSteps, setRoadmapSteps] = useState<RoadmapStepItem[]>(() =>
    buildFallbackRoadmap('Programming', false)
  );
  const [selectedLessonStep, setSelectedLessonStep] = useState<number>(1);
  const [lessonTab, setLessonTab] = useState<'theory' | 'practice'>('theory');
  const [lessonCheckOption, setLessonCheckOption] = useState<number | null>(null);

  const [activeQuizQuestions, setActiveQuizQuestions] = useState<QuizQuestion[]>([]);
  const [isGeneratingAiQuiz, setIsGeneratingAiQuiz] = useState<boolean>(false);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [quickHintText, setQuickHintText] = useState<string | null>(null);
  const [isLoadingHint, setIsLoadingHint] = useState(false);

  const [pdfBooks, setPdfBooks] = useState<PdfBookItem[]>([]);
  const [bookSearch, setBookSearch] = useState<string>('');
  const [isLoadingBooks, setIsLoadingBooks] = useState<boolean>(false);
  const [activeBookStudying, setActiveBookStudying] = useState<string | null>(null);
  const [bookAiSummary, setBookAiSummary] = useState<string | null>(null);
  const [isAskingBook, setIsAskingBook] = useState<boolean>(false);

  useEffect(() => {
    if (currentScreen === 'Auth' || !userEmail.trim()) return;
    const snapshot: PersistedAccountState = {
      isDemo: isDemoAccount,
      totalXp,
      streakDays,
      quizzesTakenCount,
      totalCorrectAnswers,
      totalQuestionsAnswered,
      activeSubject,
      customSubjectInput,
      chatMessages,
      roadmapSteps,
      selectedLessonStep,
      booksReadCount,
    };
    try {
      localStorage.setItem(normalizeAccountKey(userEmail), JSON.stringify(snapshot));
    } catch {
      // Ignore storage error
    }
  }, [
    currentScreen,
    userEmail,
    isDemoAccount,
    totalXp,
    streakDays,
    quizzesTakenCount,
    totalCorrectAnswers,
    totalQuestionsAnswered,
    activeSubject,
    customSubjectInput,
    chatMessages,
    roadmapSteps,
    selectedLessonStep,
    booksReadCount,
  ]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    let removeFocusListener = () => {};
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
          setHasUpdateAvailable(true);
        }

        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker);
              setHasUpdateAvailable(true);
            }
          });
        });

        const checkUpdate = () => {
          reg.update().catch(() => {});
        };
        window.addEventListener('focus', checkUpdate);
        removeFocusListener = () => window.removeEventListener('focus', checkUpdate);
      })
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      removeFocusListener();
    };
  }, []);

  const handleApplyAppUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  const attachFileAsImage = (file: File, switchToAskScreen = true) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64Data = result.split(',')[1] || '';
      setSelectedImage({
        previewUrl: result,
        base64: base64Data,
        mimeType: file.type || 'image/jpeg',
      });
      setSolveError(null);
      if (switchToAskScreen) {
        setCurrentScreen('Ask');
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (currentScreen !== 'Ask' && currentScreen !== 'Chat') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            attachFileAsImage(blob, true);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [currentScreen]);

  const fetchPdfBooks = async () => {
    setIsLoadingBooks(true);
    try {
      const res = await fetch('/api/books');
      const data = await res.json();
      if (Array.isArray(data.books)) {
        setPdfBooks(data.books);
      }
    } catch {
      // Ignore if offline
    } finally {
      setIsLoadingBooks(false);
    }
  };

  useEffect(() => {
    fetchPdfBooks();
  }, []);

  const handleStudyWithBook = async (book: PdfBookItem) => {
    setActiveBookStudying(book.title);
    setIsAskingBook(true);
    setBookAiSummary(null);
    if (streakDays === 0) setStreakDays(1);
    try {
      const res = await fetch('/api/ask-book', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({
          fileName: book.fileName,
          question:
            'Summarize the core chapters, key concepts, and a step-by-step study order for this textbook.',
          lang: 'en',
        }),
      });
      const data = await res.json();
      if (data.answer) {
        setBookAiSummary(data.answer);
        setTotalXp((xp) => xp + 20);
        setBooksReadCount((c) => c + 1);
      } else {
        setBookAiSummary(data.error || 'Error reading book');
      }
    } catch {
      setBookAiSummary('Connection error.');
    } finally {
      setIsAskingBook(false);
    }
  };

  const applyAccountSession = (
    emailOrId: string,
    displayName: string,
    demoFlag: boolean,
    forceFresh = false
  ) => {
    const stateToLoad = forceFresh
      ? createFreshAccountState()
      : readPersistedAccountState(emailOrId, demoFlag);

    if (forceFresh && emailOrId.trim()) {
      try {
        localStorage.setItem(normalizeAccountKey(emailOrId), JSON.stringify(stateToLoad));
      } catch {
        // Ignore storage error
      }
    }

    setUserEmail(emailOrId);
    setUserName(displayName);
    setIsDemoAccount(demoFlag);
    setTotalXp(stateToLoad.totalXp);
    setStreakDays(stateToLoad.streakDays);
    setQuizzesTakenCount(stateToLoad.quizzesTakenCount);
    setTotalCorrectAnswers(stateToLoad.totalCorrectAnswers);
    setTotalQuestionsAnswered(stateToLoad.totalQuestionsAnswered);
    setBooksReadCount(stateToLoad.booksReadCount);
    setActiveSubject(stateToLoad.activeSubject);
    setCustomSubjectInput(stateToLoad.customSubjectInput);
    setChatMessages(stateToLoad.chatMessages);
    setRoadmapSteps(stateToLoad.roadmapSteps);
    setSelectedLessonStep(stateToLoad.selectedLessonStep);

    setAskInput('');
    setSelectedImage(null);
    setSolvedData(null);
    setLessonTab('theory');
    setLessonCheckOption(null);
    setRoadmapNotice(null);
    setActiveQuizQuestions([]);
    setCurrentQuizIndex(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setQuizScore(0);
    setQuickHintText(null);
    setBookAiSummary(null);
    setActiveBookStudying(null);
  };

  const handleFillDemoUser = () => {
    setAuthTab('login');
    setAuthError(null);
    setUserName(DEMO_ACCOUNT.name);
    setUserEmail(DEMO_ACCOUNT.email);
    setUserPassword(DEMO_ACCOUNT.password);
    setUserConfirmPassword('');
  };

  const handleCompleteAuth = () => {
    setAuthError(null);
    const cleanEmailOrUser = userEmail.trim();
    const cleanName = userName.trim();

    if (authTab === 'register') {
      if (!cleanName) {
        setAuthError('Please enter your full name.');
        return;
      }
      if (!cleanEmailOrUser || !cleanEmailOrUser.includes('@')) {
        setAuthError('Please enter a valid email address.');
        return;
      }
      if (!userPassword || userPassword.length < 4) {
        setAuthError('Please enter a password (at least 4 characters).');
        return;
      }
      if (userPassword !== userConfirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
      const isDemoReg = cleanEmailOrUser.toLowerCase() === DEMO_ACCOUNT.email.toLowerCase();
      applyAccountSession(cleanEmailOrUser, cleanName, isDemoReg, !isDemoReg);
      setCurrentScreen('Home');
      return;
    }

    if (!cleanEmailOrUser) {
      setAuthError('Please enter your email or username.');
      return;
    }
    if (!userPassword) {
      setAuthError('Please enter your password.');
      return;
    }

    const demoFlag = cleanEmailOrUser.toLowerCase() === DEMO_ACCOUNT.email.toLowerCase();
    const resolvedName =
      cleanName ||
      (demoFlag
        ? DEMO_ACCOUNT.name
        : cleanEmailOrUser.includes('@')
          ? cleanEmailOrUser.split('@')[0]
          : cleanEmailOrUser);

    applyAccountSession(cleanEmailOrUser, resolvedName, demoFlag, false);
    setCurrentScreen('Home');
  };

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      alert(
        'To install on your phone: Open this URL in Chrome/Safari -> tap Share or Menu (⋮) -> "Add to Home Screen".'
      );
    }
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    attachFileAsImage(file, true);
    e.target.value = '';
  };

  const generateRoadmapForTopic = async (topicRaw: string, nextSubject?: string) => {
    const clean = topicRaw.trim();
    if (!clean) return;

    const targetSubject = nextSubject || clean;
    setActiveSubject(targetSubject);
    setRoadmapSteps(buildFallbackRoadmap(clean, false));
    setSelectedLessonStep(1);
    setLessonCheckOption(null);
    setRoadmapNotice(null);
    setCurrentScreen('Roadmap');
    setIsGeneratingRoadmap(true);

    try {
      const res = await fetch('/api/generate-roadmap', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({
          subject: clean,
          level: 'Beginner',
          goal: 'Master core knowledge',
          lang: 'en',
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.steps) && data.steps.length > 0) {
        setRoadmapSteps(data.steps);
        setSelectedLessonStep(1);
      } else {
        setRoadmapNotice(
          `Showing structured starter roadmap for "${clean}". (${data?.error || 'AI API unavailable'})`
        );
      }
    } catch (err: any) {
      setRoadmapNotice(
        `Showing structured starter roadmap for "${clean}". (${err?.message || 'Network error'})`
      );
    } finally {
      setIsGeneratingRoadmap(false);
    }
  };

  const handleSelectSubject = async (
    subjObj: { name: string; prompt: string },
    autoRoadmap: boolean
  ) => {
    setActiveSubject(subjObj.name);
    setCustomSubjectInput(subjObj.name);

    if (autoRoadmap) {
      await generateRoadmapForTopic(subjObj.name, subjObj.name);
    }
  };

  const handleCustomRoadmap = async (topicName: string) => {
    await generateRoadmapForTopic(topicName);
  };

  const handleGenerateAdaptiveQuiz = async (topicToUse?: string, subjectOverride?: string) => {
    const subj = (subjectOverride || activeSubject || 'General').trim();
    const topic = (topicToUse || subj).trim();
    setIsGeneratingAiQuiz(true);
    setQuickHintText(null);
    try {
      const res = await fetch('/api/generate-adaptive-quiz', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({
          recentTopic: topic,
          subject: subj,
          lang: 'en',
        }),
      });
      const data = await res.json();
      if (data.quiz && Array.isArray(data.quiz.questions) && data.quiz.questions.length > 0) {
        setActiveQuizQuestions(data.quiz.questions);
        setCurrentQuizIndex(0);
        setSelectedOption(null);
        setIsAnswered(false);
        setQuizScore(0);
        setCurrentScreen('Quiz');
      }
    } catch {
      // Keep empty
    } finally {
      setIsGeneratingAiQuiz(false);
    }
  };

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, isStreaming]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || chatInput).trim();
    if (!text || isStreaming) return;

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const aiMessageId = `ai-${Date.now()}`;
    const initialAiMessage: ChatMessage = {
      id: aiMessageId,
      role: 'model',
      text: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updatedMessages = [...chatMessages, userMessage];
    setChatMessages([...updatedMessages, initialAiMessage]);
    if (!textToSend) setChatInput('');
    setIsStreaming(true);
    if (streakDays === 0) setStreakDays(1);

    const controller = new AbortController();
    setAbortController(controller);

    const requestBody = JSON.stringify({
      messages: updatedMessages.map((m) => ({ role: m.role, text: m.text })),
      mode: chatMode,
      role: chatRole,
      subject: activeSubject,
      lang: 'en',
    });

    const fallbackToNonStreamChat = async (reason?: string) => {
      const fallbackRes = await fetch('/api/chat', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: requestBody,
        signal: controller.signal,
      });
      const fallbackData = await fallbackRes.json().catch(() => ({}));
      if (!fallbackRes.ok) {
        throw new Error(fallbackData.error || reason || `HTTP ${fallbackRes.status}`);
      }
      const replyText = String(fallbackData.text || '').trim();
      if (!replyText) {
        throw new Error(reason || 'Empty response from AI.');
      }
      setChatMessages((prev) =>
        prev.map((msg) => (msg.id === aiMessageId ? { ...msg, text: replyText } : msg))
      );
      setTotalXp((xp) => xp + 10);
    };

    try {
      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: requestBody,
        signal: controller.signal,
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      let receivedText = '';
      let streamError = '';

      if (res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data: ')) continue;
            const parsed = JSON.parse(trimmed.replace(/^data:\s*/, '') || '{}');
            if (parsed?.error) {
              streamError = String(parsed.error);
            }
            if (parsed?.text) {
              receivedText += String(parsed.text);
              setChatMessages((prev) =>
                prev.map((msg) => (msg.id === aiMessageId ? { ...msg, text: receivedText } : msg))
              );
            }
          }
        }
      }

      if (!receivedText.trim()) {
        await fallbackToNonStreamChat(streamError);
      } else {
        setTotalXp((xp) => xp + 10);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        try {
          await fallbackToNonStreamChat(err?.message);
        } catch (fallbackErr: any) {
          const detail = fallbackErr?.message || err?.message || '';
          setChatMessages((prev) =>
            prev.map((msg) =>
              msg.id === aiMessageId
                ? {
                    ...msg,
                    text: `⚠️ Chat failed${detail ? `: ${detail}` : '. Please verify your Gemini API key or quota.'}`,
                  }
                : msg
            )
          );
        }
      }
    } finally {
      setIsStreaming(false);
      setAbortController(null);
    }
  };

  const handleSolveProblem = async () => {
    if (!askInput.trim() && !selectedImage) {
      setSolveError('Please enter a problem or upload an image.');
      return;
    }
    setSolveError(null);
    setIsSolving(true);
    if (streakDays === 0) setStreakDays(1);
    try {
      const res = await fetch('/api/solve', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({
          problemText: askInput,
          imageBase64: selectedImage?.base64 || '',
          imageMimeType: selectedImage?.mimeType || 'image/jpeg',
          subject: activeSubject,
          isDetailed: askDetailed,
          mode: chatMode,
          lang: 'en',
        }),
      });
      const data = await res.json();
      if (data.solution) {
        setSolvedData(data.solution);
        setTotalXp((xp) => xp + 15);
      } else {
        setSolveError(data.error || 'Error');
      }
    } catch (err: any) {
      setSolveError(err?.message || 'Network error');
    } finally {
      setIsSolving(false);
    }
  };

  const handleGetQuickHint = async () => {
    const q = activeQuizQuestions[currentQuizIndex];
    if (!q) return;
    setIsLoadingHint(true);
    try {
      const res = await fetch('/api/quick-hint', {
        method: 'POST',
        headers: buildAiHeaders(),
        body: JSON.stringify({ question: q.prompt, subject: activeSubject, lang: 'en' }),
      });
      const data = await res.json();
      setQuickHintText(data.hint || '');
    } finally {
      setIsLoadingHint(false);
    }
  };

  const handleQuizAnswer = (index: number) => {
    if (isAnswered) return;
    const currentQ = activeQuizQuestions[currentQuizIndex];
    if (!currentQ) return;
    setSelectedOption(index);
    setIsAnswered(true);
    setTotalQuestionsAnswered((n) => n + 1);
    if (streakDays === 0) setStreakDays(1);
    if (index === currentQ.correct) {
      setQuizScore((s) => s + 1);
      setTotalCorrectAnswers((c) => c + 1);
      setTotalXp((xp) => xp + (currentQ.xpReward || 20));
    }
  };

  const handleQuizNext = () => {
    if (currentQuizIndex + 1 < activeQuizQuestions.length) {
      setCurrentQuizIndex((i) => i + 1);
      setSelectedOption(null);
      setIsAnswered(false);
      setQuickHintText(null);
    } else {
      setQuizzesTakenCount((q) => q + 1);
      setCurrentScreen('Result');
    }
  };

  const openLessonForStep = (stepNumber: number) => {
    setSelectedLessonStep(stepNumber);
    setLessonTab('theory');
    setLessonCheckOption(null);
    setCurrentScreen('Lesson');
  };

  const handleCompleteLessonExercise = (stepNumber: number, optionIdx: number) => {
    const target = roadmapSteps.find((s) => s.step === stepNumber);
    if (!target || lessonCheckOption !== null) return;
    setLessonCheckOption(optionIdx);
    if (streakDays === 0) setStreakDays(1);
    if (optionIdx === target.miniExercise.correct && target.status !== 'done') {
      setRoadmapSteps((prev) =>
        prev.map((st, idx) => {
          if (st.step === stepNumber) return { ...st, status: 'done' };
          if (idx > 0 && prev[idx - 1]?.step === stepNumber && st.status === 'upcoming') {
            return { ...st, status: 'current' };
          }
          return st;
        })
      );
      setTotalXp((xp) => xp + 25);
    }
  };

  const activeLesson = roadmapSteps.find((s) => s.step === selectedLessonStep) || roadmapSteps[0];
  const completedStepsCount = roadmapSteps.filter((s) => s.status === 'done').length;
  const progressPercentage =
    roadmapSteps.length > 0 ? Math.round((completedStepsCount / roadmapSteps.length) * 100) : 0;
  const accuracyPercentage =
    totalQuestionsAnswered > 0 ? Math.round((totalCorrectAnswers / totalQuestionsAnswered) * 100) : 0;
  const displayInitial = (userName.trim()[0] || 'U').toUpperCase();
  const filteredBooks = pdfBooks.filter((b) =>
    b.title.toLowerCase().includes(bookSearch.trim().toLowerCase())
  );
  const currentTopicLabel = customSubjectInput.trim() || activeSubject;
  const learnerRank =
    totalXp >= 200 ? 'Scholar Rank' : totalXp >= 60 ? 'Explorer Rank' : 'Rookie Rank';

  return (
    <div className="min-h-screen bg-[#04091A] text-slate-100 flex flex-col font-sans overflow-x-hidden">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleImageFileChange}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileChange}
        className="hidden"
      />

      {/* Desktop Top Bar */}
      <header className="hidden lg:flex w-full bg-[#091330]/95 backdrop-blur border-b border-blue-500/20 px-4 lg:px-8 py-2.5 flex-wrap items-center justify-between gap-3 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <img
            src="/app-icon.jpg"
            alt="AI Learning"
            className="w-9 h-9 rounded-xl object-cover border border-sky-400/40 shadow"
          />
          <div>
            <h1 className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
              AI Learning &middot; AI Study Mentor
              <span className="text-[10px] bg-sky-500/15 text-sky-300 px-2 py-0.5 rounded-full border border-sky-400/30 font-mono">
                ENGLISH
              </span>
            </h1>
            <p className="text-[11px] text-slate-400">{t.brandSub}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleInstallPwa}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-500/30 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.installPwa}</span>
          </button>

          <div className="flex items-center bg-[#0D1B42] p-1 rounded-xl border border-blue-500/20 text-xs">
            <button
              onClick={() => setDeviceFrame('mobile')}
              title="Compact mobile frame"
              className={`px-2.5 py-1 rounded-lg ${
                deviceFrame === 'mobile' ? 'bg-[#1D6BFF] text-white' : 'text-slate-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setDeviceFrame('responsive')}
              title="Responsive full width"
              className={`px-2.5 py-1 rounded-lg ${
                deviceFrame === 'responsive' ? 'bg-[#1D6BFF] text-white' : 'text-slate-400'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Container */}
      <div className="flex-1 w-full max-w-7xl mx-auto p-0 sm:p-4 lg:p-6 flex justify-center">
        <div
          className={`app-shell ${
            deviceFrame === 'mobile' ? 'app-shell--mobile' : 'app-shell--responsive'
          }`}
        >
          {/* Compact Top Bar for Mobile / Tablet */}
          <div className="lg:hidden px-4 sm:px-6 pt-3 pb-2 flex justify-between items-center text-xs text-slate-300 border-b border-blue-500/10">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-sky-400" />
              <span className="font-bold text-white text-xs">AI Learning</span>
            </div>
            <button
              onClick={handleInstallPwa}
              className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-400/35 font-bold"
            >
              PWA
            </button>
          </div>

          {/* In-app Update Banner */}
          {hasUpdateAvailable && (
            <div className="mx-3 sm:mx-6 mt-2 p-2.5 rounded-2xl bg-linear-to-r from-[#133899] to-[#0B256B] border border-sky-300/50 shadow-lg flex items-center justify-between gap-2 z-40">
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-white leading-tight">{t.updateTitle}</p>
                <p className="text-[10px] text-sky-200 leading-tight">{t.updateDesc}</p>
              </div>
              <button
                type="button"
                onClick={handleApplyAppUpdate}
                className="px-3 py-1.5 rounded-xl bg-sky-400 text-[#041029] font-extrabold text-[11px] shrink-0 hover:bg-sky-300 transition"
              >
                {t.updateBtn}
              </button>
            </div>
          )}

          {/* Screen Body */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-6 space-y-4 sm:space-y-5">
            {/* 1. UNIFIED WELCOME + LOGIN / REGISTER SCREEN */}
            {currentScreen === 'Auth' && (
              <div className="relative space-y-4 py-1 max-w-xl mx-auto w-full">
                <div className="pointer-events-none absolute -top-12 right-0 w-64 h-64 rounded-full bg-sky-500/20 blur-3xl" />
                <div className="pointer-events-none absolute bottom-10 -left-10 w-64 h-64 rounded-full bg-blue-600/20 blur-3xl" />

                <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 text-sky-300 text-xs font-bold">
                      <GraduationCap className="w-4 h-4 text-sky-400" />
                      <span>AI Learning</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      AI{' '}
                      <span className="text-transparent bg-clip-text bg-linear-to-r from-sky-300 to-cyan-300">
                        Learning
                      </span>
                    </h2>
                    <p className="text-xs sm:text-sm font-bold text-slate-100 leading-snug">
                      {t.heroHeadline}
                    </p>
                    <p className="text-[11px] text-slate-300/90 leading-relaxed border-l-2 border-sky-400 pl-2.5">
                      {t.heroSubline}
                    </p>
                  </div>

                  <div className="relative shrink-0">
                    <div className="absolute -inset-1.5 rounded-3xl bg-linear-to-tr from-[#1D6BFF] to-[#00C2FF] opacity-50 blur-md" />
                    <img
                      src="/app-icon.jpg"
                      alt="AI Learning Mascot"
                      className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover border-2 border-sky-300/60 shadow-2xl"
                    />
                  </div>
                </div>

                <div className="relative z-10 grid grid-cols-4 gap-1.5 sm:gap-2 p-2.5 rounded-2xl glass-card border border-sky-400/20">
                  <div className="flex flex-col items-center text-center gap-1 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/20 flex items-center justify-center text-sky-300">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <p className="text-[10px] font-bold text-white leading-tight truncate w-full">
                      {t.feat1Title}
                    </p>
                    <p className="text-[9px] text-slate-400 leading-tight truncate w-full">
                      {t.feat1Sub}
                    </p>
                  </div>
                  <div className="flex flex-col items-center text-center gap-1 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-cyan-500/20 flex items-center justify-center text-cyan-300">
                      <User className="w-4 h-4" />
                    </div>
                    <p className="text-[10px] font-bold text-white leading-tight truncate w-full">
                      {t.feat2Title}
                    </p>
                    <p className="text-[9px] text-slate-400 leading-tight truncate w-full">
                      {t.feat2Sub}
                    </p>
                  </div>
                  <div className="flex flex-col items-center text-center gap-1 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-indigo-500/20 flex items-center justify-center text-indigo-300">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <p className="text-[10px] font-bold text-white leading-tight truncate w-full">
                      {t.feat3Title}
                    </p>
                    <p className="text-[9px] text-slate-400 leading-tight truncate w-full">
                      {t.feat3Sub}
                    </p>
                  </div>
                  <div className="flex flex-col items-center text-center gap-1 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-300">
                      <Zap className="w-4 h-4" />
                    </div>
                    <p className="text-[10px] font-bold text-white leading-tight truncate w-full">
                      {t.feat4Title}
                    </p>
                    <p className="text-[9px] text-slate-400 leading-tight truncate w-full">
                      {t.feat4Sub}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 p-4 rounded-3xl glass-card border border-sky-400/25 space-y-3.5">
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#071029] border border-blue-500/20">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('login');
                        setAuthError(null);
                      }}
                      className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        authTab === 'login'
                          ? 'btn-primary-glow text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <User className="w-3.5 h-3.5" />
                      <span>{t.tabLogin}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('register');
                        setAuthError(null);
                      }}
                      className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                        authTab === 'register'
                          ? 'btn-primary-glow text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t.tabRegister}</span>
                    </button>
                  </div>

                  {authTab === 'register' && (
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={userName}
                        onChange={(e) => setUserName(e.target.value)}
                        placeholder={t.fullNamePlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#08122E] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  )}

                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCompleteAuth()}
                      placeholder={
                        authTab === 'login' ? t.loginIdentifierPlaceholder : t.emailPlaceholder
                      }
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#08122E] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                  </div>

                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={userPassword}
                      onChange={(e) => setUserPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCompleteAuth()}
                      placeholder={t.passPlaceholder}
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#08122E] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-sky-300"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {authTab === 'register' && (
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={userConfirmPassword}
                        onChange={(e) => setUserConfirmPassword(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCompleteAuth()}
                        placeholder={t.confirmPassPlaceholder}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#08122E] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  )}

                  {authTab === 'login' && (
                    <div className="flex items-center justify-between text-[11px]">
                      <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="rounded border-blue-400/40 bg-[#08122E] text-sky-500"
                        />
                        <span>{t.rememberMe}</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleFillDemoUser}
                        className="text-sky-400 hover:underline font-medium"
                      >
                        Demo: {DEMO_ACCOUNT.email}
                      </button>
                    </div>
                  )}

                  {authError && (
                    <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/30 text-[11px] text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCompleteAuth}
                    className="w-full py-3 btn-primary-glow text-white rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition hover:opacity-95"
                  >
                    <span>{authTab === 'login' ? t.submitLogin : t.submitReg}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <div className="flex-1 h-px bg-blue-500/20" />
                    <span>{t.orContinueWith}</span>
                    <div className="flex-1 h-px bg-blue-500/20" />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCompleteAuth}
                      className="py-2 rounded-xl bg-[#08122E] hover:bg-[#122252] border border-blue-400/25 text-xs font-bold text-white flex items-center justify-center gap-2 transition"
                    >
                      <span className="text-amber-400 font-extrabold">G</span>
                      <span>Google</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteAuth}
                      className="py-2 rounded-xl bg-[#08122E] hover:bg-[#122252] border border-blue-400/25 text-xs font-bold text-white flex items-center justify-center gap-2 transition"
                    >
                      <span className="text-sky-400 font-extrabold">⊞</span>
                      <span>Microsoft</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab(authTab === 'login' ? 'register' : 'login');
                      setAuthError(null);
                    }}
                    className="w-full p-2.5 rounded-2xl bg-[#071029]/90 hover:bg-[#0D1C45] border border-sky-400/20 flex items-center justify-between gap-2 text-left transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-white truncate">
                          {authTab === 'login' ? t.noAccountBannerTitle : t.hasAccountBannerTitle}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {authTab === 'login' ? t.noAccountBannerSub : t.hasAccountBannerSub}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" />
                  </button>
                </div>

                <p className="text-center text-xs font-semibold text-sky-300/90 italic pt-0.5">
                  {t.sloganBottom}
                </p>
              </div>
            )}

            {/* 2. LEARNER PROFILE SCREEN - BENT / PASSPORT STYLE */}
            {currentScreen === 'Profile' && (
              <div className="space-y-3.5 max-w-xl mx-auto w-full">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setCurrentScreen('Home')}
                    className="px-3 py-1.5 rounded-xl bg-[#0D1A3E] hover:bg-[#15285E] border border-cyan-400/25 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Home</span>
                  </button>

                  <span className="px-3 py-1 rounded-full bg-linear-to-r from-cyan-500/15 to-indigo-500/15 border border-cyan-400/30 text-[10px] font-mono uppercase tracking-wider text-cyan-200">
                    {isDemoAccount ? 'DEMO ACCOUNT' : learnerRank}
                  </span>
                </div>

                <div className="relative p-4 rounded-3xl bg-linear-to-r from-[#0B1B47] via-[#0F2766] to-[#171C4E] border border-cyan-400/35 overflow-hidden shadow-xl">
                  <div className="pointer-events-none absolute -right-8 -bottom-10 w-40 h-40 rounded-full bg-cyan-400/15 blur-2xl" />
                  <div className="relative z-10 flex items-center gap-3.5">
                    <div className="w-15 h-15 rounded-full p-0.5 bg-linear-to-tr from-cyan-300 via-sky-500 to-indigo-400 shrink-0 shadow-lg shadow-cyan-500/25">
                      <div className="w-full h-full rounded-full bg-[#07112B] flex items-center justify-center text-lg font-black text-white">
                        {displayInitial}
                      </div>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="text-base font-extrabold text-white truncate">
                        {userName.trim() || 'Learner'}
                      </h2>
                      <p className="text-[11px] text-slate-300 truncate">
                        {userEmail.trim() || 'No email connected'}
                      </p>
                      <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">Focus: {currentTopicLabel}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5 grid grid-cols-2 sm:grid-cols-1 gap-2.5">
                    <div className="p-3 rounded-2xl bg-[#091433]/90 border border-amber-400/25 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          {t.totalPts}
                        </p>
                        <p className="text-base font-black text-amber-300 mt-0.5">{totalXp} XP</p>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-300">
                        <Flame className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[#091433]/90 border border-sky-400/25 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          {t.streak}
                        </p>
                        <p className="text-base font-black text-sky-300 mt-0.5">
                          {streakDays} {t.days}
                        </p>
                      </div>
                      <div className="w-8 h-8 rounded-xl bg-sky-500/15 flex items-center justify-center text-sky-300">
                        <Award className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-7 p-3.5 rounded-2xl bg-[#091433]/90 border border-cyan-400/20 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5 text-cyan-300" />
                          <span>{t.yourProgress}</span>
                        </span>
                        <span className="font-mono font-bold text-cyan-300">
                          {progressPercentage}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#050C21] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-cyan-400 to-blue-500 transition-all duration-300"
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <Trophy className="w-3.5 h-3.5 text-emerald-300" />
                          <span>{t.accuracy}</span>
                        </span>
                        <span className="font-mono font-bold text-emerald-300">
                          {accuracyPercentage}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#050C21] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-emerald-400 to-teal-400 transition-all duration-300"
                          style={{ width: `${accuracyPercentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-3xl bg-[#091433]/90 border border-blue-400/20 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t.fullName}
                    </label>
                    <input
                      type="text"
                      value={userName}
                      onChange={(e) => setUserName(e.target.value)}
                      placeholder={t.fullNamePlaceholder}
                      className="w-full px-3 py-2 rounded-xl bg-[#060E26] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-cyan-400 transition"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {t.emailLabel}
                    </label>
                    <input
                      type="text"
                      value={userEmail}
                      onChange={(e) => setUserEmail(e.target.value)}
                      placeholder={t.emailPlaceholder}
                      className="w-full px-3 py-2 rounded-xl bg-[#060E26] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-cyan-400 transition"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setCurrentScreen('Home')}
                    className="flex-1 py-3 px-4 rounded-2xl btn-primary-glow text-white font-bold text-xs flex items-center justify-center gap-1.5 transition hover:opacity-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>{t.saveAndHome}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setCurrentScreen('Auth');
                    }}
                    className="py-3 px-4 rounded-2xl bg-[#121633] hover:bg-[#1D224A] border border-rose-400/35 text-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t.logoutBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {/* 3. HOME SCREEN */}
            {currentScreen === 'Home' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/app-icon.jpg"
                      alt="AI Learning"
                      className="w-9 h-9 rounded-xl object-cover border border-sky-400/40 shadow"
                    />
                    <div>
                      <h2 className="font-bold text-base text-white leading-tight">AI Learning</h2>
                      <p className="text-[10px] sm:text-xs text-sky-300">{t.brandSub}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentScreen('Progress')}
                      className="p-2 rounded-full bg-[#101D42] border border-blue-400/20 text-slate-200 relative"
                    >
                      <Bell className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentScreen('Profile')}
                      title={t.profileTitle}
                      className="w-8 h-8 rounded-full bg-linear-to-tr from-[#1D6BFF] to-[#00C2FF] text-white font-bold text-xs flex items-center justify-center"
                    >
                      {displayInitial}
                    </button>
                  </div>
                </div>

                {/* Hero Banner */}
                <div className="rounded-3xl bg-linear-to-br from-[#0F286E] via-[#133899] to-[#0A1947] border border-sky-400/30 p-4 sm:p-5 relative overflow-hidden shadow-lg flex items-center min-h-28">
                  <div className="relative z-10 max-w-65 sm:max-w-md">
                    <button
                      onClick={() => setCurrentScreen('Chat')}
                      className="px-4 py-2 rounded-full btn-primary-glow text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <span>{t.startNow}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <img
                    src="/app-icon.jpg"
                    alt="Mentor Bot"
                    className="hidden sm:block absolute right-4 bottom-4 w-20 h-20 rounded-2xl object-cover border border-sky-300/30 shadow-lg"
                  />
                </div>

                {/* Stats Bar */}
                <div className="w-full grid grid-cols-3 gap-2 p-3 rounded-2xl glass-card text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-lg bg-orange-500/20 text-orange-400 shrink-0">
                      <Flame className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block truncate">{t.todayPts}</span>
                      <span className="font-bold text-white block truncate">{totalXp} XP</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 border-x border-blue-500/15 px-2 min-w-0">
                    <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block truncate">{t.streak}</span>
                      <span className="font-bold text-white block truncate">
                        {streakDays} {t.days}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 min-w-0">
                    <div className="w-8 h-8 rounded-full border-2 border-sky-400 flex items-center justify-center text-[10px] font-extrabold text-sky-300 shrink-0">
                      {progressPercentage}%
                    </div>
                    <span className="text-[10px] text-slate-300 leading-tight truncate">
                      {t.yourProgress}
                    </span>
                  </div>
                </div>

                {/* Roadmap preview right on Home */}
                <div className="p-3.5 rounded-3xl glass-card border border-sky-400/25 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Compass className="w-4 h-4 text-sky-400 shrink-0" />
                      <h3 className="font-bold text-xs sm:text-sm text-white truncate">
                        Roadmap · {currentTopicLabel}
                      </h3>
                    </div>
                    <button
                      onClick={() => setCurrentScreen('Roadmap')}
                      className="text-[11px] text-sky-400 font-semibold hover:underline shrink-0"
                    >
                      Open full map →
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {roadmapSteps.slice(0, 3).map((st, idx) => (
                      <button
                        key={st.step}
                        type="button"
                        onClick={() => openLessonForStep(st.step)}
                        className="w-full p-2.5 rounded-2xl bg-[#08122E]/90 hover:bg-[#0F1E4A] border border-blue-500/20 flex items-center justify-between gap-2 text-left transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              st.status === 'done'
                                ? 'bg-emerald-500 text-white'
                                : idx === 0
                                  ? 'btn-primary-glow text-white'
                                  : 'bg-[#101D42] text-slate-300'
                            }`}
                          >
                            {st.status === 'done' ? '✓' : st.step}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{st.title}</p>
                            <p className="text-[10px] text-slate-400 truncate">{st.sub}</p>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* 15 Subjects Grid */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                      <span>{t.exploreSubjects}</span>
                    </h3>
                    <button
                      onClick={() => setShowCustomSubjectModal((v) => !v)}
                      className="text-[11px] text-sky-400 font-semibold hover:underline"
                    >
                      {t.customSubBtn}
                    </button>
                  </div>

                  {showCustomSubjectModal && (
                    <div className="p-2.5 rounded-2xl glass-card flex gap-2">
                      <input
                        type="text"
                        value={customSubjectInput}
                        onChange={(e) => setCustomSubjectInput(e.target.value)}
                        placeholder={t.customSubPlaceholder}
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#060D24] border border-sky-400/30 text-xs text-white"
                      />
                      <button
                        onClick={() => {
                          if (customSubjectInput.trim()) {
                            handleCustomRoadmap(customSubjectInput.trim());
                            setShowCustomSubjectModal(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl btn-primary-glow text-white text-xs font-bold shrink-0"
                      >
                        {t.drawMapBtn}
                      </button>
                    </div>
                  )}

                  <div className="subjects-grid">
                    {ALL_SUBJECTS.map((subj) => {
                      const IconComp = subj.icon;
                      const isSelected = activeSubject === subj.name;
                      return (
                        <button
                          key={subj.name}
                          onClick={() => {
                            if (subj.name === 'Custom') {
                              setShowCustomSubjectModal(true);
                            } else {
                              handleSelectSubject(subj, true);
                            }
                          }}
                          className={`p-2.5 rounded-2xl flex flex-col items-center justify-center gap-1.5 min-w-0 overflow-hidden transition border ${
                            isSelected
                              ? 'bg-blue-600/35 border-sky-400 shadow-md shadow-sky-500/20'
                              : 'bg-[#0E1B42]/90 border-blue-500/15 hover:border-sky-400/40'
                          }`}
                        >
                          <IconComp className={`w-5 h-5 shrink-0 ${subj.color}`} />
                          <span className="text-[10px] sm:text-xs font-medium text-slate-200 text-center leading-tight wrap-break-word w-full">
                            {subj.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Mentor Banner + Snap Photo CTA */}
                <div className="p-3.5 sm:p-4 rounded-3xl glass-card flex flex-col gap-3">
                  <div className="space-y-1">
                    <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>AI Mentor &middot; {activeSubject}</span>
                    </h4>
                    <p className="text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                      {t.mentorCardSub}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 w-full">
                    <button
                      onClick={() => setCurrentScreen('Chat')}
                      className="px-3 py-2.5 rounded-2xl btn-primary-glow text-white font-bold text-xs flex items-center justify-center gap-1.5 min-w-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.chatWithAi}</span>
                    </button>
                    <button
                      onClick={() => setCurrentScreen('Ask')}
                      className="px-3 py-2.5 rounded-2xl bg-[#0D1E4D] hover:bg-[#162C6B] border border-sky-400/35 text-sky-200 font-bold text-xs flex items-center justify-center gap-1.5 transition min-w-0"
                    >
                      <Camera className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span className="truncate">Snap & Ask AI</span>
                    </button>
                  </div>
                </div>

                {/* 4 Quick Feature Tiles */}
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { screen: 'Roadmap' as Screen, label: t.tileMap, icon: MapPin },
                    { screen: 'Library' as Screen, label: t.tileBooks, icon: BookOpen },
                    { screen: 'Quiz' as Screen, label: t.tileQuiz, icon: CheckCircle2 },
                    { screen: 'Progress' as Screen, label: t.tileProgress, icon: TrendingUp },
                  ].map((tile) => {
                    const TileIcon = tile.icon;
                    return (
                      <button
                        key={tile.screen}
                        onClick={() => setCurrentScreen(tile.screen)}
                        className="p-2.5 rounded-2xl bg-[#0E1B42]/90 border border-blue-500/15 hover:border-sky-400/40 flex flex-col items-center text-center gap-1.5 transition"
                      >
                        <TileIcon className="w-4 h-4 text-sky-400" />
                        <span className="text-[10px] sm:text-xs text-slate-200 font-medium leading-tight">
                          {tile.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. CHAT SCREEN */}
            {currentScreen === 'Chat' && (
              <div className="flex flex-col min-h-160 space-y-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setCurrentScreen('Home')}
                        className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className="text-base font-bold text-white">{t.askAiTitle}</h2>
                        <p className="text-[10px] text-sky-300">
                          {t.selectedSub}: {activeSubject}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-sky-300 border border-sky-400/30">
                      Gemini Pro
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {t.modes.map((label, idx) => {
                      const isSelected =
                        (idx === 0 && chatRole === 'mentor' && chatMode !== 'fast') ||
                        (idx === 1 && chatRole === 'examiner') ||
                        (idx === 2 && chatRole === 'socratic') ||
                        (idx === 3 && chatMode === 'fast');
                      return (
                        <button
                          key={label}
                          onClick={() => {
                            if (idx === 3) {
                              setChatMode('fast');
                              setChatRole('mentor');
                            } else if (idx === 1) {
                              setChatRole('examiner');
                              setChatMode('complex');
                            } else if (idx === 2) {
                              setChatRole('socratic');
                              setChatMode('complex');
                            } else {
                              setChatRole('mentor');
                              setChatMode('general');
                            }
                          }}
                          className={`p-2 rounded-2xl text-[10px] font-semibold text-center leading-tight border transition ${
                            isSelected
                              ? 'btn-primary-glow text-white border-sky-300/50'
                              : 'bg-[#0E1B42] text-slate-300 border-blue-500/20'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div
                  ref={chatScrollRef}
                  className="flex-1 overflow-y-auto overflow-x-hidden space-y-2.5 pr-1 min-h-65"
                >
                  {chatMessages.length === 0 ? (
                    <div className="p-5 rounded-3xl glass-card text-center space-y-2.5 my-4">
                      <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/30 mx-auto flex items-center justify-center">
                        <MessageSquare className="w-6 h-6 text-sky-300" />
                      </div>
                      <h3 className="text-sm font-bold text-white">{t.emptyChatTitle}</h3>
                      <p className="text-[11px] text-slate-300 leading-relaxed max-w-md mx-auto">
                        {t.emptyChatDesc}
                      </p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[90%] p-3 rounded-2xl text-xs leading-relaxed wrap-break-word ${
                            msg.role === 'user'
                              ? 'bg-linear-to-r from-[#1D6BFF] to-[#0099FF] text-white rounded-tr-none'
                              : 'glass-card text-slate-100 rounded-tl-none'
                          }`}
                        >
                          <MathRenderer
                            content={msg.text || (isStreaming ? '...' : '')}
                            className="text-slate-100"
                          />
                        </div>
                        <span className="text-[9px] text-slate-500 mt-0.5 px-1">{msg.timestamp}</span>
                      </div>
                    ))
                  )}
                  {isStreaming && (
                    <div className="flex items-center gap-3">
                      {abortController && (
                        <button
                          type="button"
                          onClick={() => abortController.abort()}
                          className="text-[11px] text-rose-400 underline flex items-center gap-1"
                        >
                          <StopCircle className="w-3 h-3" /> Stop
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          abortController?.abort();
                          setIsStreaming(false);
                          setAbortController(null);
                        }}
                        className="text-[11px] text-sky-300 underline flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Reset
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>{t.quickHints}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      'Solve quadratic equation x^2 - 5x + 6 = 0',
                      'Explain chemical redox balancing',
                      'Summarize Newton laws of motion',
                      'Compare Present Perfect vs Past Simple',
                    ].map((promptStr) => (
                      <button
                        key={promptStr}
                        onClick={() => handleSendMessage(promptStr)}
                        className="px-3 py-2 rounded-xl bg-[#0E1B42] hover:bg-[#162963] border border-blue-500/20 text-[10px] text-slate-200 flex items-center justify-between gap-1 text-left transition"
                      >
                        <span className="truncate">{promptStr}</span>
                        <ArrowRight className="w-3 h-3 text-sky-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#0E1B42] border border-sky-400/30">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                      placeholder={t.chatPlaceholder}
                      className="flex-1 min-w-0 px-2.5 py-1.5 bg-transparent text-xs text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendMessage()}
                      disabled={!chatInput.trim()}
                      className="w-8 h-8 rounded-xl btn-primary-glow text-white flex items-center justify-center disabled:opacity-40 shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="p-2 rounded-xl bg-[#0E1B42] border border-blue-500/20 flex flex-col items-center gap-1 text-[9px] text-slate-300"
                    >
                      <Camera className="w-3.5 h-3.5 text-sky-400" />
                      <span>{t.btnSnap}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="p-2 rounded-xl bg-[#0E1B42] border border-blue-500/20 flex flex-col items-center gap-1 text-[9px] text-slate-300"
                    >
                      <Mic className="w-3.5 h-3.5 text-sky-400" />
                      <span>{t.btnGallery}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentScreen('Library')}
                      className="p-2 rounded-xl bg-[#0E1B42] border border-blue-500/20 flex flex-col items-center gap-1 text-[9px] text-slate-300"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-sky-400" />
                      <span>{t.btnBooks}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatMessages([])}
                      className="p-2 rounded-xl bg-[#0E1B42] border border-blue-500/20 flex flex-col items-center gap-1 text-[9px] text-slate-300"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                      <span>{t.btnClear}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 5. ASK / PROBLEM SOLVER & SNAP PHOTO SCREEN */}
            {currentScreen === 'Ask' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentScreen('Home')}
                      className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <h2 className="text-base font-bold text-white">{t.solveTitle}</h2>
                      <p className="text-[10px] text-sky-300">{t.solveSub}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setAskDetailed((d) => !d)}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[#101D42] border border-blue-500/20 text-sky-300 font-semibold"
                  >
                    {askDetailed ? 'Detailed' : 'Summary'}
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-dashed border-sky-400/40 bg-[#0D1A3E]/80 text-center space-y-2.5">
                  {selectedImage ? (
                    <div className="space-y-2">
                      <img
                        src={selectedImage.previewUrl}
                        alt="Uploaded problem"
                        className="max-h-48 rounded-xl border border-sky-400/40 mx-auto object-contain"
                      />
                      <div className="flex items-center justify-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => cameraInputRef.current?.click()}
                          className="px-3 py-1 rounded-full bg-[#162963] text-sky-300 text-[10px] font-semibold"
                        >
                          Retake Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => galleryInputRef.current?.click()}
                          className="px-3 py-1 rounded-full bg-[#162963] text-sky-300 text-[10px] font-semibold"
                        >
                          Change Image
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedImage(null)}
                          className="px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 text-[10px] font-bold"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-center gap-3 flex-wrap">
                        <button
                          type="button"
                          onClick={() => cameraInputRef.current?.click()}
                          className="px-3.5 py-2.5 rounded-xl btn-primary-glow text-white flex items-center gap-1.5 text-xs font-bold"
                        >
                          <Camera className="w-4 h-4" />
                          <span>Open Camera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => galleryInputRef.current?.click()}
                          className="px-3.5 py-2.5 rounded-xl bg-[#162963] border border-sky-400/30 text-sky-200 flex items-center gap-1.5 text-xs font-bold"
                        >
                          <ImagePlus className="w-4 h-4 text-sky-300" />
                          <span>Upload Photo</span>
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-white">{t.uploadTitle}</p>
                      <p className="text-[10px] text-slate-400">{t.uploadHint}</p>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2 p-2 rounded-2xl bg-[#0E1B42] border border-sky-400/30">
                  <input
                    type="text"
                    value={askInput}
                    onChange={(e) => setAskInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSolveProblem()}
                    placeholder={t.solveInputPlaceholder}
                    className="flex-1 min-w-0 px-2 py-1 bg-transparent text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSolveProblem}
                    disabled={isSolving}
                    className="px-3.5 py-1.5 rounded-xl btn-primary-glow text-white text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    {isSolving ? (
                      <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{isSolving ? t.solvingBtn : t.solveBtn}</span>
                  </button>
                </div>

                {solveError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-[11px] text-rose-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{solveError}</span>
                  </div>
                )}

                {!solvedData ? (
                  <div className="p-5 rounded-2xl glass-card text-center space-y-2">
                    <Sparkles className="w-7 h-7 text-sky-400 mx-auto" />
                    <h3 className="text-xs font-bold text-white">{t.emptySolveTitle}</h3>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{t.emptySolveDesc}</p>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl glass-card space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                        <span>{t.detailSolution}</span>
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-sky-300 font-semibold">
                        {solvedData.steps?.length || 0} {t.stepsCount}
                      </span>
                    </div>

                    <div className="text-xs text-slate-200 space-y-2 leading-relaxed">
                      <MathRenderer content={solvedData.problemStatement} />
                      <div className="p-2.5 rounded-xl bg-[#060D24] border border-sky-400/25 text-center font-bold text-sky-200">
                        <MathRenderer content={solvedData.finalAnswer} />
                      </div>
                      {solvedData.steps?.slice(0, 2).map((step, i) => (
                        <div key={i} className="text-[11px] text-slate-300">
                          <MathRenderer content={step} />
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() => setCurrentScreen('Solution')}
                      className="w-full py-2 rounded-xl bg-[#132559] hover:bg-[#1B3378] border border-sky-400/25 text-[11px] font-semibold text-sky-300 transition"
                    >
                      {t.viewFullSteps}
                    </button>

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button className="py-1.5 rounded-xl bg-[#08122E] border border-blue-500/20 text-[10px] text-slate-300">
                        {t.helpful}
                      </button>
                      <button className="py-1.5 rounded-xl bg-[#08122E] border border-blue-500/20 text-[10px] text-slate-300">
                        {t.notHelpful}
                      </button>
                      <button
                        onClick={() =>
                          handleGenerateAdaptiveQuiz(solvedData.problemStatement, activeSubject)
                        }
                        className="py-1.5 rounded-xl bg-[#08122E] border border-blue-500/20 text-[10px] text-sky-300 font-semibold"
                      >
                        {t.practiceQuiz}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 6. FULL SOLUTION SCREEN */}
            {currentScreen === 'Solution' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentScreen('Ask')}
                      className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <h2 className="text-base font-bold text-white">{t.detailSolution}</h2>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-sky-300 font-mono">
                    {activeSubject}
                  </span>
                </div>

                {!solvedData ? (
                  <div className="p-5 rounded-2xl glass-card text-center space-y-2">
                    <h3 className="text-xs font-bold text-white">{t.emptySolveTitle}</h3>
                    <p className="text-[11px] text-slate-400">{t.emptySolveDesc}</p>
                  </div>
                ) : (
                  <>
                    <div className="p-3.5 rounded-2xl glass-card space-y-1.5 text-xs">
                      <MathRenderer
                        content={solvedData.problemStatement}
                        className="text-slate-100"
                      />
                    </div>
                    <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-white text-center">
                      <MathRenderer content={solvedData.finalAnswer} />
                    </div>
                    <div className="p-4 rounded-2xl glass-card space-y-2.5">
                      {solvedData.steps?.map((st, i) => (
                        <div key={i} className="flex items-start gap-2.5 text-xs">
                          <div className="w-6 h-6 rounded-full bg-[#1D6BFF] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {i + 1}
                          </div>
                          <div className="flex-1 bg-[#08122E] p-3 rounded-xl border border-blue-500/15 text-slate-200">
                            <MathRenderer content={st} />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="p-3.5 rounded-2xl glass-card space-y-2 text-xs">
                      <MathRenderer
                        content={solvedData.eli5Explanation}
                        className="text-slate-300"
                      />
                      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-400/25 text-amber-200">
                        <MathRenderer content={solvedData.quickTip} />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 7. QUIZ SCREEN */}
            {currentScreen === 'Quiz' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentScreen('Home')}
                      className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <h2 className="text-base font-bold text-white">Quiz &middot; {activeSubject}</h2>
                      <p className="text-[10px] text-sky-300">{t.quizSub}</p>
                    </div>
                  </div>
                  <BarChart3 className="w-4 h-4 text-sky-400" />
                </div>

                <div className="p-4 rounded-3xl bg-linear-to-b from-[#132C73] to-[#0B1942] border border-sky-400/30 text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 mx-auto flex items-center justify-center">
                    <Award className="w-7 h-7 text-amber-400" />
                  </div>
                  <h3 className="text-base font-extrabold text-white">{t.challengeTitle}</h3>
                  <p className="text-[11px] text-blue-100/80">{t.challengeDesc}</p>
                  <button
                    onClick={() => handleGenerateAdaptiveQuiz(activeSubject, activeSubject)}
                    disabled={isGeneratingAiQuiz}
                    className="px-6 py-2 rounded-full btn-primary-glow text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isGeneratingAiQuiz ? '...' : t.genQuizBtn}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{t.popularTopics}</span>
                    <button
                      onClick={() => setCurrentScreen('Home')}
                      className="text-[10px] text-sky-400"
                    >
                      {t.seeAll}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {ALL_SUBJECTS.slice(0, 6).map((sub) => (
                      <button
                        key={sub.name}
                        onClick={() => {
                          setActiveSubject(sub.name);
                          handleGenerateAdaptiveQuiz(sub.name, sub.name);
                        }}
                        className={`p-2.5 rounded-2xl border text-center text-[11px] font-semibold transition ${
                          activeSubject === sub.name
                            ? 'bg-blue-600/35 border-sky-400 text-white'
                            : 'bg-[#0E1B42] border-blue-500/15 text-slate-200'
                        }`}
                      >
                        {sub.name}
                      </button>
                    ))}
                  </div>
                </div>

                {activeQuizQuestions.length === 0 ? (
                  <div className="p-4 rounded-2xl glass-card text-center text-[11px] text-slate-300">
                    {t.emptyQuizNotice}
                  </div>
                ) : (
                  activeQuizQuestions[currentQuizIndex] && (
                    <div className="p-3.5 rounded-2xl glass-card space-y-2.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-sky-300">
                          Q{currentQuizIndex + 1}/{activeQuizQuestions.length} &middot;{' '}
                          {activeQuizQuestions[currentQuizIndex].levelBadge || 'Adaptive'}
                        </span>
                        <button
                          onClick={handleGetQuickHint}
                          className="text-amber-300 font-semibold"
                        >
                          {isLoadingHint ? '...' : t.quickHintBtn}
                        </button>
                      </div>

                      <div className="text-xs sm:text-sm font-semibold text-white">
                        <MathRenderer content={activeQuizQuestions[currentQuizIndex].prompt} />
                      </div>

                      {quickHintText && (
                        <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200">
                          <MathRenderer content={quickHintText} />
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {activeQuizQuestions[currentQuizIndex].options.map((opt, idx) => {
                          const isSelected = selectedOption === idx;
                          const isCorrect = idx === activeQuizQuestions[currentQuizIndex].correct;
                          return (
                            <button
                              key={idx}
                              onClick={() => handleQuizAnswer(idx)}
                              className={`w-full p-2.5 rounded-xl border text-left text-[11px] transition ${
                                isAnswered
                                  ? isCorrect
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                                    : isSelected
                                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                                      : 'bg-[#08122E] border-blue-500/15 text-slate-400'
                                  : 'bg-[#08122E] border-blue-500/20 text-slate-200 hover:border-sky-400'
                              }`}
                            >
                              <MathRenderer content={opt} />
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <button
                          onClick={handleQuizNext}
                          className="w-full py-2.5 btn-primary-glow text-white rounded-xl text-xs font-bold"
                        >
                          {currentQuizIndex + 1 < activeQuizQuestions.length
                            ? t.nextQ
                            : t.seeResult}
                        </button>
                      )}
                    </div>
                  )
                )}

                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl glass-card text-center">
                  <div>
                    <p className="text-sm font-extrabold text-amber-400">{totalXp}</p>
                    <p className="text-[10px] text-slate-400">{t.totalPts}</p>
                  </div>
                  <div className="border-x border-blue-500/15">
                    <p className="text-sm font-extrabold text-emerald-400">{accuracyPercentage}%</p>
                    <p className="text-[10px] text-slate-400">{t.accuracy}</p>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-sky-300">{streakDays}</p>
                    <p className="text-[10px] text-slate-400">{t.streak}</p>
                  </div>
                </div>
              </div>
            )}

            {/* 8. RESULT SCREEN */}
            {currentScreen === 'Result' && (
              <div className="space-y-4 py-4 text-center">
                <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-400/40 mx-auto flex items-center justify-center">
                  <Award className="w-8 h-8 text-amber-400" />
                </div>
                <h2 className="text-2xl font-extrabold text-white">
                  {quizScore}/{activeQuizQuestions.length}
                </h2>
                <p className="text-xs text-sky-300">{activeSubject}</p>
                <button
                  onClick={() => setCurrentScreen('Progress')}
                  className="w-full max-w-sm mx-auto py-3 btn-primary-glow text-white rounded-2xl font-bold text-xs block"
                >
                  {t.tileProgress} →
                </button>
              </div>
            )}

            {/* 9. GPS ROADMAP SCREEN */}
            {currentScreen === 'Roadmap' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={() => setCurrentScreen('Home')}
                      className="w-8 h-8 rounded-full bg-[#101D42] border border-blue-400/20 text-slate-200 flex items-center justify-center"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <h2 className="text-base font-bold text-white leading-tight">
                        Learning Roadmap
                      </h2>
                      <p className="text-[10px] text-sky-300">
                        AI builds the best path from what you want first
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleCustomRoadmap(currentTopicLabel)}
                    disabled={isGeneratingRoadmap}
                    className="px-3 py-1.5 rounded-xl bg-[#101D42] border border-sky-400/35 text-sky-300 text-[11px] font-bold flex items-center gap-1.5 hover:bg-[#17295C] transition"
                  >
                    <Settings
                      className={`w-3.5 h-3.5 ${isGeneratingRoadmap ? 'animate-spin' : ''}`}
                    />
                    <span>Customize</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-2xl glass-card border border-sky-400/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-linear-to-tr from-[#1D6BFF] to-[#00C2FF] flex items-center justify-center shrink-0 shadow-md shadow-sky-500/30">
                        <Compass className="w-5 h-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] text-sky-300 font-semibold">
                          Your Goal & Priority
                        </p>
                        <h3 className="text-xs font-extrabold text-white truncate">
                          {currentTopicLabel}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customSubjectInput}
                      onChange={(e) => setCustomSubjectInput(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === 'Enter' && handleCustomRoadmap(customSubjectInput)
                      }
                      placeholder={`What in ${activeSubject} do you want to learn first?`}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#060D24] border border-blue-400/25 text-xs text-white focus:outline-none focus:border-sky-400"
                    />
                    <button
                      onClick={() => handleCustomRoadmap(customSubjectInput)}
                      disabled={isGeneratingRoadmap}
                      className="px-3.5 py-2 rounded-xl btn-primary-glow text-white text-xs font-bold shrink-0 flex items-center gap-1"
                    >
                      {isGeneratingRoadmap ? (
                        <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{t.drawMapBtn}</span>
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400">
                      Quick pick what to learn first:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(activeSubject === 'Programming'
                        ? [
                            'Full-stack from 0',
                            'Python First',
                            'Web Frontend (HTML/CSS/JS)',
                            'C# & ASP.NET Core',
                            'Kotlin Android',
                          ]
                        : [
                            `${activeSubject} from Zero`,
                            'Core Formulas & Theory',
                            'Exam Practice & Speed',
                            'Real-world Applications',
                          ]
                      ).map((chip) => (
                        <button
                          key={chip}
                          onClick={() => {
                            setCustomSubjectInput(chip);
                            handleCustomRoadmap(chip);
                          }}
                          className="px-2.5 py-1 rounded-full bg-[#0A1638] hover:bg-[#152B69] border border-sky-400/25 text-[10px] text-sky-200 font-medium transition"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {roadmapNotice && (
                  <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{roadmapNotice}</span>
                  </div>
                )}

                <div className="p-3.5 rounded-3xl glass-card border border-sky-400/25 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                      <span>
                        Roadmap · {currentTopicLabel} ({progressPercentage}%)
                      </span>
                    </h3>
                    <button
                      onClick={() => setCurrentScreen('Progress')}
                      className="px-2.5 py-1 rounded-full bg-[#10204D] border border-sky-400/30 text-[10px] text-sky-300 font-semibold"
                    >
                      Overview
                    </button>
                  </div>

                  {roadmapSteps.length === 0 ? (
                    <div className="py-8 px-4 text-center space-y-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/30 mx-auto flex items-center justify-center">
                        <Compass className="w-6 h-6 text-sky-300" />
                      </div>
                      <h4 className="text-xs font-bold text-white">{t.emptyMapTitle}</h4>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{t.emptyMapDesc}</p>
                    </div>
                  ) : (
                    <div className="relative pl-8 space-y-3 before:content-[''] before:absolute before:left-3.25 before:top-5 before:bottom-5 before:w-0.5 before:bg-linear-to-b before:from-sky-400 before:via-blue-500/60 before:to-slate-700">
                      {roadmapSteps.map((st, index) => {
                        const isDone = st.status === 'done';
                        const isCurrent = st.status === 'current' || (index === 0 && !isDone);
                        const stagePercent = isDone ? 100 : 0;

                        return (
                          <div key={st.step} className="relative">
                            <div
                              className={`absolute -left-8 top-4 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold z-10 ${
                                isDone
                                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                                  : isCurrent
                                    ? 'btn-primary-glow text-white ring-4 ring-sky-400/25'
                                    : 'bg-[#0B173B] text-slate-400 border border-blue-400/30'
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : isCurrent ? (
                                <Play className="w-3.5 h-3.5 ml-0.5" />
                              ) : (
                                '🔒'
                              )}
                            </div>

                            <div
                              onClick={() => openLessonForStep(st.step)}
                              className={`p-3 rounded-2xl border cursor-pointer transition space-y-2 ${
                                isCurrent
                                  ? 'bg-linear-to-r from-[#112866] to-[#0B1840] border-sky-400/50 shadow-lg'
                                  : 'bg-[#08122E]/90 border-blue-500/20 hover:border-sky-400/35'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1 min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="px-2 py-0.5 rounded-full bg-blue-500/25 text-sky-300 text-[9px] font-bold">
                                      Stage {st.step}
                                    </span>
                                    <span
                                      className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                                        isDone
                                          ? 'bg-emerald-500/20 text-emerald-300'
                                          : isCurrent
                                            ? 'bg-sky-500/20 text-sky-300'
                                            : 'text-slate-400'
                                      }`}
                                    >
                                      {isDone
                                        ? 'Completed ✓'
                                        : isCurrent
                                          ? 'Ready to start'
                                          : 'Locked'}
                                    </span>
                                  </div>

                                  <h4 className="text-xs font-extrabold text-white leading-snug">
                                    {st.title}
                                  </h4>
                                  <p className="text-[10px] text-slate-300 line-clamp-2">
                                    {st.summary}
                                  </p>
                                </div>

                                <div className="w-11 h-11 rounded-xl bg-[#0D1E4D] border border-sky-400/30 flex items-center justify-center shrink-0">
                                  <Code2 className="w-5 h-5 text-sky-300" />
                                </div>
                              </div>

                              <div className="flex items-center gap-2 pt-0.5">
                                <div className="flex-1 h-1.5 rounded-full bg-[#050B1E] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-linear-to-r from-[#1D6BFF] to-[#00C2FF] transition-all duration-500"
                                    style={{ width: `${stagePercent}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-bold text-sky-300 font-mono">
                                  {stagePercent}%
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-3xl bg-linear-to-r from-[#0F245E] to-[#09163B] border border-sky-400/30 flex items-center gap-3">
                  <img
                    src="/app-icon.jpg"
                    alt="AI Mentor"
                    className="w-14 h-14 rounded-2xl object-cover border border-sky-300/40 shrink-0 shadow"
                  />
                  <div className="flex-1 space-y-1.5 min-w-0">
                    <p className="text-[11px] text-slate-200 leading-snug">
                      Start from Stage 1 or ask AI Mentor to customize your learning path!
                    </p>
                    <button
                      onClick={() => {
                        handleSendMessage(
                          `Guide me step-by-step for my roadmap: ${currentTopicLabel}`
                        );
                        setCurrentScreen('Chat');
                      }}
                      className="px-3.5 py-1.5 rounded-full btn-primary-glow text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span>Ask AI Mentor →</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 10. LESSON SCREEN */}
            {currentScreen === 'Lesson' && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentScreen('Roadmap')}
                    className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-sky-400">
                      {currentTopicLabel}
                    </span>
                    <h2 className="text-base font-bold text-white">
                      {activeLesson ? activeLesson.title : t.emptyMapTitle}
                    </h2>
                  </div>
                </div>

                {!activeLesson ? (
                  <div className="p-5 rounded-2xl glass-card text-center space-y-2">
                    <p className="text-[11px] text-slate-300">{t.emptyMapDesc}</p>
                    <button
                      onClick={() => setCurrentScreen('Roadmap')}
                      className="px-4 py-2 rounded-xl btn-primary-glow text-white text-xs font-bold"
                    >
                      {t.gpsTitle} →
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex bg-[#0E1B42] p-1 rounded-xl text-xs border border-blue-500/20">
                      <button
                        onClick={() => setLessonTab('theory')}
                        className={`flex-1 py-1.5 rounded-lg font-semibold ${
                          lessonTab === 'theory' ? 'bg-[#1D6BFF] text-white' : 'text-slate-400'
                        }`}
                      >
                        Core Theory
                      </button>
                      <button
                        onClick={() => setLessonTab('practice')}
                        className={`flex-1 py-1.5 rounded-lg font-semibold ${
                          lessonTab === 'practice' ? 'bg-[#1D6BFF] text-white' : 'text-slate-400'
                        }`}
                      >
                        Quick Check
                      </button>
                    </div>

                    {lessonTab === 'theory' ? (
                      <div className="space-y-3">
                        <div className="p-4 rounded-2xl glass-card text-xs text-slate-200 leading-relaxed">
                          <MathRenderer content={activeLesson.summary} />
                        </div>
                        <div className="p-3.5 rounded-2xl bg-blue-950/60 border border-sky-400/30 text-xs text-sky-200 font-mono overflow-x-auto">
                          <MathRenderer content={activeLesson.formula} />
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl glass-card space-y-3 text-xs">
                        <p className="font-bold text-white">{activeLesson.miniExercise.question}</p>
                        <div className="space-y-2">
                          {activeLesson.miniExercise.options.map((opt, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleCompleteLessonExercise(activeLesson.step, idx)}
                              className={`w-full p-2.5 rounded-xl border text-left ${
                                lessonCheckOption !== null
                                  ? idx === activeLesson.miniExercise.correct
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                                    : 'bg-[#08122E] border-blue-500/15 text-slate-400'
                                  : 'bg-[#08122E] border-blue-500/20 text-slate-200'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        {lessonCheckOption !== null && (
                          <p className="text-[11px] text-sky-200">
                            {activeLesson.miniExercise.explanation}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const currentSubject = activeSubject || 'General';
                        const currentTopic =
                          activeLesson.lessonTopic || activeLesson.title || currentSubject;
                        setActiveQuizQuestions([]);
                        handleGenerateAdaptiveQuiz(`${currentSubject} - ${currentTopic}`, currentSubject);
                      }}
                      disabled={isGeneratingAiQuiz}
                      className="w-full py-3 btn-primary-glow text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {isGeneratingAiQuiz ? (
                        <>
                          <RotateCcw className="w-4 h-4 animate-spin" />
                          <span>Generating {activeSubject} quiz...</span>
                        </>
                      ) : (
                        <span>{t.practiceQuiz} →</span>
                      )}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* 11. PDF TEXTBOOK LIBRARY SCREEN */}
            {currentScreen === 'Library' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentScreen('Home')}
                      className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <h2 className="text-base font-bold text-white">{t.libraryTitle}</h2>
                      <p className="text-[10px] text-sky-300">{t.librarySub}</p>
                    </div>
                  </div>
                  <button
                    onClick={fetchPdfBooks}
                    className="p-2 rounded-xl bg-[#101D42] border border-blue-500/20 text-sky-300"
                    title="Refresh books"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${isLoadingBooks ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={bookSearch}
                    onChange={(e) => setBookSearch(e.target.value)}
                    placeholder={t.searchBookPlaceholder}
                    className="w-full min-w-0 pl-9 pr-3 py-2 rounded-xl bg-[#0E1B42] border border-blue-400/25 text-xs text-white"
                  />
                </div>

                {(isAskingBook || bookAiSummary) && (
                  <div className="p-4 rounded-2xl glass-card border border-sky-400/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {t.bookAiResultTitle} {activeBookStudying}
                        </span>
                      </span>
                      <button
                        onClick={() => setBookAiSummary(null)}
                        className="text-[10px] text-slate-400 hover:text-white"
                      >
                        ✕
                      </button>
                    </div>
                    {isAskingBook ? (
                      <p className="text-xs text-sky-200 animate-pulse">
                        AI is reading the PDF textbook...
                      </p>
                    ) : (
                      <div className="text-xs text-slate-100 leading-relaxed max-h-60 overflow-y-auto pr-1">
                        <MathRenderer content={bookAiSummary || ''} />
                      </div>
                    )}
                  </div>
                )}

                {filteredBooks.length === 0 ? (
                  <div className="p-6 rounded-3xl glass-card text-center space-y-2">
                    <FileText className="w-8 h-8 text-sky-400 mx-auto" />
                    <h3 className="text-xs font-bold text-white">{t.emptyBooksTitle}</h3>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{t.emptyBooksDesc}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {filteredBooks.map((book) => (
                      <div key={book.fileName} className="p-3.5 rounded-2xl glass-card space-y-2.5">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-rose-400" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-xs font-bold text-white leading-snug">
                              {book.title}
                            </h3>
                            <p className="text-[10px] text-slate-400 mt-0.5">
                              PDF &bull; {book.sizeMb} MB
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={book.url}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => {
                              if (streakDays === 0) setStreakDays(1);
                              setTotalXp((xp) => xp + 10);
                              setBooksReadCount((c) => c + 1);
                            }}
                            className="py-2 rounded-xl bg-[#08122E] hover:bg-[#132559] border border-blue-500/25 text-sky-300 text-[11px] font-bold flex items-center justify-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{t.openPdfBtn}</span>
                          </a>
                          <button
                            onClick={() => handleStudyWithBook(book)}
                            disabled={isAskingBook && activeBookStudying === book.title}
                            className="py-2 rounded-xl btn-primary-glow text-white text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{t.askBookBtn}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 12. PROGRESS SCREEN */}
            {currentScreen === 'Progress' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentScreen('Home')}
                    className="p-1.5 rounded-full bg-[#101D42] text-slate-200"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <h2 className="text-lg font-bold text-white">{t.tileProgress}</h2>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 rounded-2xl glass-card text-center">
                    <p className="text-lg font-extrabold text-sky-300">{progressPercentage}%</p>
                    <p className="text-[10px] text-slate-400">{t.yourProgress}</p>
                  </div>
                  <div className="p-3 rounded-2xl glass-card text-center">
                    <p className="text-lg font-extrabold text-amber-400">{streakDays}</p>
                    <p className="text-[10px] text-slate-400">{t.streak}</p>
                  </div>
                  <div className="p-3 rounded-2xl glass-card text-center">
                    <p className="text-lg font-extrabold text-emerald-400">{quizzesTakenCount}</p>
                    <p className="text-[10px] text-slate-400">Quizzes</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 rounded-2xl glass-card text-center">
                    <p className="text-base font-extrabold text-white">{totalXp} XP</p>
                    <p className="text-[10px] text-slate-400">{t.totalPts}</p>
                  </div>
                  <div className="p-3 rounded-2xl glass-card text-center">
                    <p className="text-base font-extrabold text-cyan-300">{booksReadCount}</p>
                    <p className="text-[10px] text-slate-400">PDF Sessions</p>
                  </div>
                </div>

                {totalXp === 0 && booksReadCount === 0 && quizzesTakenCount === 0 && (
                  <div className="p-5 rounded-2xl glass-card text-center space-y-2">
                    <TrendingUp className="w-7 h-7 text-sky-400 mx-auto" />
                    <h3 className="text-xs font-bold text-white">{t.emptyProgressTitle}</h3>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {t.emptyProgressDesc}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Navigation Bar */}
          {currentScreen !== 'Auth' && (
            <div className="bg-[#091330] border-t border-blue-500/20 px-2 sm:px-6 py-2 flex items-center justify-around select-none">
              {[
                { id: 'Home', label: t.navHome, icon: HomeIcon },
                { id: 'Chat', label: t.navChat, icon: MessageSquare },
                { id: 'Ask', label: t.navSolve, icon: Camera },
                { id: 'Roadmap', label: t.navMap, icon: Compass },
                { id: 'Library', label: t.navBooks, icon: BookOpen },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = currentScreen === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setCurrentScreen(tab.id as Screen)}
                    className={`flex flex-col items-center justify-center py-1 px-2.5 sm:px-4 rounded-2xl transition ${
                      isActive ? 'text-sky-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div
                      className={`p-1.5 rounded-xl transition ${isActive ? 'bg-blue-500/20' : ''}`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] sm:text-xs mt-0.5">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}