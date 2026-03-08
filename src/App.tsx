/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area,
  BarChart, Bar, Legend
} from 'recharts';
import { 
  LayoutDashboard, TrendingUp, ShieldCheck, User, LogOut, 
  Search, AlertCircle, CheckCircle2, Loader2, Mail, Lock, 
  ArrowRight, BarChart3, PieChart, Activity, Globe, Leaf
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";

// --- Types ---
interface UserData {
  id: number;
  email: string;
  name: string;
}

interface MarketData {
  time: string;
  price: number;
  esgScore: number;
  volume: number;
}

// --- Constants ---
const MOCK_MARKET_DATA: MarketData[] = Array.from({ length: 20 }, (_, i) => ({
  time: `Day ${i + 1}`,
  price: 150 + Math.random() * 50,
  esgScore: 70 + Math.random() * 20,
  volume: 1000 + Math.random() * 500,
}));

// --- Components ---

const Input = ({ label, type = "text", ...props }: any) => (
  <div className="space-y-1.5">
    <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</label>
    <input
      type={type}
      className="w-full bg-zinc-50 border border-zinc-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
      {...props}
    />
  </div>
);

const Button = ({ children, variant = "primary", loading = false, ...props }: any) => {
  const variants = {
    primary: "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm",
    secondary: "bg-white text-zinc-900 border border-zinc-200 hover:bg-zinc-50 shadow-sm",
    ghost: "text-zinc-600 hover:bg-zinc-100",
  };

  return (
    <button
      disabled={loading}
      className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg font-medium text-sm transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100 ${variants[variant as keyof typeof variants]}`}
      {...props}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : children}
    </button>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<'login' | 'register' | 'forgot' | 'dashboard'>('login');
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Auth States
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  // Dashboard States
  const [symbol, setSymbol] = useState('AAPL');
  const [prediction, setPrediction] = useState<any>(null);
  const [isPredicting, setIsPredicting] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
      setView('dashboard');
    }
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const endpoint = view === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body = view === 'login' ? { email, password } : { email, password, name };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();

      if (data.success) {
        if (view === 'login') {
          localStorage.setItem('token', data.token);
          localStorage.setItem('user', JSON.stringify(data.user));
          setUser(data.user);
          setView('dashboard');
        } else {
          setSuccess("Registration successful! Please login.");
          setView('login');
        }
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError("Connection failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.success) setSuccess(data.message);
      else setError(data.message);
    } catch (err) {
      setError("Failed to process request.");
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setView('login');
  };

  const runPrediction = async () => {
    setIsPredicting(true);
    setPrediction(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: `Analyze the ESG market trend for ${symbol}. 
        Provide a JSON response with:
        - trend: "Bullish", "Bearish", or "Neutral"
        - confidence: 0-100
        - esgImpact: "High", "Medium", "Low"
        - summary: 2 sentence analysis
        - futurePrice: estimated price in 30 days`,
        config: { responseMimeType: "application/json" }
      });

      const result = JSON.parse(response.text || '{}');
      setPrediction(result);
      
      // Save to DB
      await fetch('/api/predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user?.id, symbol, data: result }),
      });
    } catch (err) {
      console.error(err);
      setError("AI Prediction failed. Please check your API key.");
    } finally {
      setIsPredicting(false);
    }
  };

  if (view === 'dashboard' && user) {
    return (
      <div className="min-h-screen bg-zinc-50 flex">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-zinc-200 flex flex-col">
          <div className="p-6 flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-zinc-900 leading-none">AI-ESG</h1>
              <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-widest mt-1">Market Predictor</p>
            </div>
          </div>

          <nav className="flex-1 px-4 py-4 space-y-1">
            <button className="w-full flex items-center gap-3 px-4 py-2.5 bg-emerald-50 text-emerald-700 rounded-lg font-medium text-sm">
              <LayoutDashboard className="w-4 h-4" /> Dashboard
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-2.5 text-zinc-600 hover:bg-zinc-50 rounded-lg font-medium text-sm transition-colors">
              <TrendingUp className="w-4 h-4" /> Market Trends
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-2.5 text-zinc-600 hover:bg-zinc-50 rounded-lg font-medium text-sm transition-colors">
              <ShieldCheck className="w-4 h-4" /> ESG Analysis
            </button>
          </nav>

          <div className="p-4 border-t border-zinc-100">
            <div className="flex items-center gap-3 px-4 py-3 bg-zinc-50 rounded-xl">
              <div className="w-8 h-8 bg-zinc-200 rounded-full flex items-center justify-center">
                <User className="w-4 h-4 text-zinc-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-zinc-900 truncate">{user.name}</p>
                <p className="text-xs text-zinc-500 truncate">{user.email}</p>
              </div>
              <button onClick={logout} className="text-zinc-400 hover:text-red-500 transition-colors">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-8">
          <header className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-zinc-900">Market Overview</h2>
              <p className="text-zinc-500 text-sm">Real-time ESG-integrated market intelligence.</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  placeholder="Search Ticker (e.g. TSLA)"
                  className="pl-10 pr-4 py-2 bg-white border border-zinc-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 w-64"
                />
              </div>
              <Button onClick={runPrediction} loading={isPredicting}>
                <Activity className="w-4 h-4" /> Predict Trend
              </Button>
            </div>
          </header>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">+12.5%</span>
              </div>
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">Current Price</p>
              <h3 className="text-2xl font-bold text-zinc-900 mt-1">$184.20</h3>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                  <Leaf className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-full">AAA</span>
              </div>
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">ESG Score</p>
              <h3 className="text-2xl font-bold text-zinc-900 mt-1">84/100</h3>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-zinc-400">24h Vol</span>
              </div>
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">Market Cap</p>
              <h3 className="text-2xl font-bold text-zinc-900 mt-1">$2.4T</h3>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Chart */}
            <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-zinc-200 shadow-sm">
              <div className="flex items-center justify-between mb-8">
                <h3 className="font-bold text-zinc-900">Price & ESG Correlation</h3>
                <div className="flex gap-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                    <div className="w-3 h-3 rounded-full bg-emerald-500" /> Price
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                    <div className="w-3 h-3 rounded-full bg-blue-500" /> ESG Score
                  </div>
                </div>
              </div>
              <div className="h-[400px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={MOCK_MARKET_DATA}>
                    <defs>
                      <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#94a3b8'}} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#94a3b8'}} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    />
                    <Area type="monotone" dataKey="price" stroke="#10b981" fillOpacity={1} fill="url(#colorPrice)" strokeWidth={3} />
                    <Area type="monotone" dataKey="esgScore" stroke="#3b82f6" fill="transparent" strokeWidth={2} strokeDasharray="5 5" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Prediction Panel */}
            <div className="bg-zinc-900 text-white p-8 rounded-3xl shadow-xl flex flex-col">
              <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" /> AI Prediction
              </h3>
              
              <AnimatePresence mode="wait">
                {isPredicting ? (
                  <motion.div 
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex-1 flex flex-col items-center justify-center text-center space-y-4"
                  >
                    <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
                    <div>
                      <p className="font-bold">Analyzing Market Sentiment</p>
                      <p className="text-zinc-400 text-sm">Processing ESG data points...</p>
                    </div>
                  </motion.div>
                ) : prediction ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                    className="flex-1 space-y-6"
                  >
                    <div className="bg-white/10 rounded-2xl p-4">
                      <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest mb-1">Predicted Trend</p>
                      <div className="flex items-center justify-between">
                        <span className={`text-2xl font-black ${prediction.trend === 'Bullish' ? 'text-emerald-400' : 'text-red-400'}`}>
                          {prediction.trend}
                        </span>
                        <span className="text-sm font-bold bg-white/20 px-2 py-1 rounded-lg">
                          {prediction.confidence}% Conf.
                        </span>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-zinc-400">ESG Impact</span>
                        <span className="font-bold text-emerald-400">{prediction.esgImpact}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-zinc-400">30D Target</span>
                        <span className="font-bold">${prediction.futurePrice}</span>
                      </div>
                      <div className="pt-4 border-t border-white/10">
                        <p className="text-zinc-400 text-xs leading-relaxed italic">
                          "{prediction.summary}"
                        </p>
                      </div>
                    </div>

                    <Button variant="primary" className="w-full mt-auto bg-emerald-500 hover:bg-emerald-400">
                      Generate Full Report
                    </Button>
                  </motion.div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                    <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
                      <TrendingUp className="w-8 h-8 text-zinc-600" />
                    </div>
                    <div>
                      <p className="font-bold text-zinc-400">No Prediction Active</p>
                      <p className="text-zinc-500 text-sm">Enter a ticker and click predict to start AI analysis.</p>
                    </div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- Auth Views ---
  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg shadow-emerald-600/20">
            <Globe className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-black text-zinc-900 tracking-tight">AI-ESG</h1>
          <p className="text-zinc-500 mt-2 font-medium">Market Trend Prediction System</p>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-xl shadow-zinc-200/50 border border-zinc-100">
          <AnimatePresence mode="wait">
            {view === 'login' && (
              <motion.form 
                key="login" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                onSubmit={handleAuth} className="space-y-6"
              >
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-zinc-900">Welcome Back</h2>
                  <p className="text-sm text-zinc-500">Enter your credentials to access the dashboard.</p>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-lg text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {error}
                  </div>
                )}
                {success && (
                  <div className="bg-emerald-50 text-emerald-600 p-3 rounded-lg text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> {success}
                  </div>
                )}

                <div className="space-y-4">
                  <Input label="Email Address" type="email" value={email} onChange={(e: any) => setEmail(e.target.value)} required />
                  <Input label="Password" type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} required />
                </div>

                <div className="flex items-center justify-between">
                  <button type="button" onClick={() => setView('forgot')} className="text-xs font-bold text-emerald-600 hover:text-emerald-700">
                    Forgot Password?
                  </button>
                </div>

                <Button className="w-full" loading={loading}>
                  Sign In <ArrowRight className="w-4 h-4" />
                </Button>

                <p className="text-center text-xs text-zinc-500">
                  Don't have an account?{' '}
                  <button type="button" onClick={() => setView('register')} className="font-bold text-emerald-600 hover:text-emerald-700">
                    Create Account
                  </button>
                </p>
              </motion.form>
            )}

            {view === 'register' && (
              <motion.form 
                key="register" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                onSubmit={handleAuth} className="space-y-6"
              >
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-zinc-900">Create Account</h2>
                  <p className="text-sm text-zinc-500">Join our advanced ESG prediction network.</p>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-lg text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {error}
                  </div>
                )}

                <div className="space-y-4">
                  <Input label="Full Name" value={name} onChange={(e: any) => setName(e.target.value)} required />
                  <Input label="Email Address" type="email" value={email} onChange={(e: any) => setEmail(e.target.value)} required />
                  <Input label="Password" type="password" value={password} onChange={(e: any) => setPassword(e.target.value)} required />
                </div>

                <Button className="w-full" loading={loading}>
                  Register Now <ArrowRight className="w-4 h-4" />
                </Button>

                <p className="text-center text-xs text-zinc-500">
                  Already have an account?{' '}
                  <button type="button" onClick={() => setView('login')} className="font-bold text-emerald-600 hover:text-emerald-700">
                    Sign In
                  </button>
                </p>
              </motion.form>
            )}

            {view === 'forgot' && (
              <motion.form 
                key="forgot" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                onSubmit={handleForgot} className="space-y-6"
              >
                <div className="space-y-2">
                  <h2 className="text-xl font-bold text-zinc-900">Reset Password</h2>
                  <p className="text-sm text-zinc-500">Enter your email to receive reset instructions.</p>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 p-3 rounded-lg text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {error}
                  </div>
                )}
                {success && (
                  <div className="bg-emerald-50 text-emerald-600 p-3 rounded-lg text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> {success}
                  </div>
                )}

                <Input label="Email Address" type="email" value={email} onChange={(e: any) => setEmail(e.target.value)} required />

                <Button className="w-full" loading={loading}>
                  Send Instructions
                </Button>

                <button type="button" onClick={() => setView('login')} className="w-full text-xs font-bold text-zinc-400 hover:text-zinc-600">
                  Back to Login
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
