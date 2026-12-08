import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
    Eye,
    EyeOff,
    Mail,
    Lock,
    ShieldCheck,
    ArrowRight,
    Sparkles,
    CheckCircle2,
    Globe2,
    Factory,
    Layers,
} from 'lucide-react';

import { authApi } from '../features/auth/authApi';
import { loginSchema } from '../features/auth/authSchemas';
import logo from '../assets/logo.jpg';
import { useAuthStore } from '../store/authStore';
import { useTranslation } from '../i18n/useTranslation';
import LocaleCurrencySwitcher from '../components/ui/LocaleCurrencySwitcher';
import Button from '../components/ui/Button';

export default function LoginPage() {
    const navigate = useNavigate();
    const { login, isAuthenticated } = useAuthStore();
    const { t } = useTranslation();
    const [showPassword, setShowPassword] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm({
        resolver: zodResolver(loginSchema),
    });

    const loginMutation = useMutation({
        mutationFn: authApi.login,
        onSuccess: (response) => {
            const { token, ...user } = response.data;
            login(user, token);
            toast.success(t('login.welcomeBack', { name: user.firstName || 'User' }));
            navigate('/');
        },
        onError: (error) => {
            const message = error.response?.data?.message || t('login.loginFailed');
            toast.error(t(message));
        },
    });

    if (isAuthenticated) {
        return <Navigate to="/" replace />;
    }

    const onSubmit = (data) => {
        loginMutation.mutate(data);
    };

    const features = [
        { text: t('login.feat1'), icon: Layers },
        { text: t('login.feat2'), icon: Factory },
        { text: t('login.feat3'), icon: Globe2 },
        { text: t('login.feat4'), icon: ShieldCheck },
    ];

    return (
        <div className="min-h-screen bg-[#F7F6F4] flex relative overflow-hidden selection:bg-[#C81D25]/15 selection:text-[#991B1B]">
            {/* Top-right Language & Currency Switcher */}
            <div className="absolute top-5 right-5 z-30">
                <LocaleCurrencySwitcher />
            </div>

            {/* Ambient Luxury Background Glows */}
            <div className="absolute -top-32 -right-32 w-[520px] h-[520px] bg-[#C81D25]/[0.06] rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-40 right-1/4 w-[460px] h-[460px] bg-amber-500/[0.05] rounded-full blur-3xl pointer-events-none" />

            {/* Left Luxury Hero Panel */}
            <div className="hidden lg:flex lg:w-[52%] xl:w-[54%] bg-gradient-to-br from-[#0B0B0D] via-[#141215] to-[#220B0F] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden">
                {/* Signature Italian Tricolor Top Accent */}
                <div className="absolute top-0 left-0 right-0 h-1 flex z-20">
                    <div className="flex-1 bg-[#009246]" />
                    <div className="flex-1 bg-white/95" />
                    <div className="flex-1 bg-[#C81D25]" />
                </div>

                {/* Subtle Luxury Architectural Grid & Radial Crimson Aura */}
                <div
                    className="absolute inset-0 opacity-[0.06] pointer-events-none"
                    style={{
                        backgroundImage:
                            'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
                        backgroundSize: '48px 48px',
                    }}
                />
                <div className="absolute -top-24 -left-24 w-[420px] h-[420px] bg-[#C81D25]/20 rounded-full blur-[120px] pointer-events-none" />
                <div className="absolute -bottom-32 -right-24 w-[460px] h-[460px] bg-amber-500/10 rounded-full blur-[120px] pointer-events-none" />

                {/* Subtle Watermark Emblem */}
                <div className="absolute -right-20 top-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full border border-white/[0.04] flex items-center justify-center pointer-events-none">
                    <div className="w-[300px] h-[300px] rounded-full border border-[#C81D25]/[0.12] flex items-center justify-center">
                        <img
                            src={logo}
                            alt=""
                            aria-hidden="true"
                            className="w-56 h-56 object-contain rounded-3xl opacity-[0.07] grayscale contrast-125"
                        />
                    </div>
                </div>

                {/* Top Brand Identity Bar */}
                <div className="z-10 flex items-center justify-between gap-4">
                    <div className="inline-flex items-center gap-3.5 bg-white/[0.06] backdrop-blur-xl px-4 py-2.5 rounded-2xl border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
                        <div className="w-12 h-12 rounded-xl bg-white p-1 flex items-center justify-center shadow-md ring-1 ring-white/20 flex-shrink-0">
                            <img
                                src={logo}
                                className="w-full h-full object-contain rounded-lg"
                                alt="ITALANKA ABRASIVES Logo"
                            />
                        </div>
                        <div className="leading-tight pr-1">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-black tracking-[0.16em] text-white">
                                    ITALANKA ABRASIVES
                                </span>
                            </div>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#F87171]">
                                (PVT) LTD · Enterprise Suite
                            </span>
                        </div>
                    </div>

                    <div className="hidden xl:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-semibold tracking-wider text-zinc-300 uppercase">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>Live Cloud ERP</span>
                    </div>
                </div>

                {/* Center Hero Content */}
                <div className="space-y-7 z-10 max-w-xl my-auto py-8">
                    {/* Italian Craftsmanship Pill */}
                    <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#C81D25]/20 via-white/[0.06] to-amber-500/15 border border-white/10 backdrop-blur-md">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span className="text-xs font-semibold tracking-wide text-zinc-100 italic">
                            Technologia abrasiva al servizio della perfezione
                        </span>
                        <span className="inline-flex items-center h-2.5 w-6 rounded-sm overflow-hidden ml-1 ring-1 ring-white/20">
                            <span className="flex-1 h-full bg-[#009246]" />
                            <span className="flex-1 h-full bg-white" />
                            <span className="flex-1 h-full bg-[#C81D25]" />
                        </span>
                    </div>

                    <div className="space-y-4">
                        <h1 className="text-4xl xl:text-[46px] font-black tracking-tight leading-[1.08] bg-gradient-to-r from-white via-zinc-100 to-amber-100/90 bg-clip-text text-transparent">
                            {t('login.heroTitle')}
                        </h1>
                        <p className="text-zinc-300/90 text-[15px] leading-relaxed max-w-lg font-normal">
                            {t('login.heroSubtitle')}
                        </p>
                    </div>

                    {/* Luxury Glass Feature Matrix */}
                    <div className="bg-white/[0.045] backdrop-blur-xl border border-white/[0.1] rounded-2xl p-6 space-y-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.45)] relative overflow-hidden">
                        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#C81D25]/60 to-transparent" />
                        {features.map(({ text, icon: Icon }, idx) => (
                            <div
                                key={idx}
                                className="flex items-center gap-3.5 group"
                            >
                                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#C81D25]/25 to-white/[0.06] border border-[#C81D25]/30 text-[#FCA5A5] flex items-center justify-center flex-shrink-0 shadow-inner">
                                    <Icon className="w-4 h-4" />
                                </div>
                                <span className="text-sm text-zinc-100/95 font-medium tracking-[0.01em]">
                                    {text}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* Precision Trust Strip */}
                    <div className="grid grid-cols-3 gap-3 pt-1">
                        <div className="rounded-xl bg-white/[0.035] border border-white/[0.07] px-4 py-3">
                            <div className="text-base font-black text-white tracking-tight">Real-Time</div>
                            <div className="text-[11px] text-zinc-400 font-medium mt-0.5">POS & Stock Control</div>
                        </div>
                        <div className="rounded-xl bg-white/[0.035] border border-white/[0.07] px-4 py-3">
                            <div className="text-base font-black text-white tracking-tight">EN · IT</div>
                            <div className="text-[11px] text-zinc-400 font-medium mt-0.5">Full Localization</div>
                        </div>
                        <div className="rounded-xl bg-white/[0.035] border border-white/[0.07] px-4 py-3">
                            <div className="text-base font-black text-white tracking-tight">EUR €+</div>
                            <div className="text-[11px] text-zinc-400 font-medium mt-0.5">Multi-Currency ERP</div>
                        </div>
                    </div>
                </div>

                {/* Footer Copyright */}
                <div className="z-10 flex items-center justify-between text-xs text-zinc-400 font-medium pt-4 border-t border-white/[0.08]">
                    <span>
                        © {new Date().getFullYear()} ITALANKA ABRASIVES (PVT) LTD. {t('login.rightsReserved')}
                    </span>
                    <span className="text-[11px] text-zinc-500 tracking-wider uppercase">
                        Precision · Quality · Excellence
                    </span>
                </div>
            </div>

            {/* Right Luxury Sign-In Panel */}
            <div className="w-full lg:w-[48%] xl:w-[46%] flex items-center justify-center p-6 sm:p-10 lg:p-12 z-10 bg-gradient-to-br from-[#FAF9F7] via-white to-[#F4F1EE]">
                <div className="w-full max-w-[440px] space-y-6">
                    {/* Mobile Brand Header */}
                    <div className="text-center lg:hidden space-y-2 pt-10">
                        <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl mb-1 border border-zinc-200/80 shadow-md p-1.5 overflow-hidden">
                            <img src={logo} className="w-full h-full object-contain" alt="ITALANKA ABRASIVES Logo" />
                        </div>
                        <h2 className="text-xl font-black tracking-[0.14em] text-zinc-900">
                            ITALANKA ABRASIVES
                        </h2>
                        <p className="text-xs font-medium text-zinc-500 italic">
                            Technologia abrasiva al servizio della perfezione
                        </p>
                    </div>

                    {/* Elevated Luxury Login Card */}
                    <div className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 shadow-[0_32px_80px_-24px_rgba(20,20,22,0.18)] rounded-[28px] relative overflow-hidden">
                        {/* Italian Tricolor Accent Top Bar */}
                        <div className="h-1.5 w-full flex">
                            <div className="flex-1 bg-[#009246]" />
                            <div className="flex-1 bg-zinc-100" />
                            <div className="flex-1 bg-[#C81D25]" />
                        </div>

                        <div className="p-7 sm:p-9">
                            {/* Brand Emblem + Title */}
                            <div className="flex items-center gap-4 mb-7 pb-6 border-b border-zinc-100">
                                <div className="w-16 h-16 rounded-2xl bg-white border border-zinc-200/80 shadow-sm p-1.5 flex items-center justify-center flex-shrink-0">
                                    <img
                                        src={logo}
                                        className="w-full h-full object-contain"
                                        alt="ITALANKA ABRASIVES"
                                    />
                                </div>
                                <div>
                                    <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#C81D25] mb-0.5">
                                        ITALANKA ABRASIVES
                                    </span>
                                    <h2 className="text-2xl sm:text-[26px] font-black text-zinc-900 tracking-tight leading-tight">
                                        {t('login.signInTitle')}
                                    </h2>
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                        {t('login.signInSubtitle')}
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-extrabold text-zinc-600 uppercase tracking-[0.14em]">
                                        {t('login.emailLabel')}
                                    </label>
                                    <div className="relative">
                                        <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="email"
                                            placeholder={t('login.emailPlaceholder')}
                                            required
                                            {...register('email')}
                                            className={`w-full pl-10 pr-4 py-3 bg-zinc-50/70 border rounded-xl text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:ring-4 transition-all duration-200 ${
                                                errors.email
                                                    ? 'border-red-500 focus:ring-red-100'
                                                    : 'border-zinc-200 focus:border-[#C81D25] focus:ring-[#C81D25]/10'
                                            }`}
                                        />
                                    </div>
                                    {errors.email && (
                                        <p className="mt-1 text-xs text-red-600 font-medium">
                                            {t(errors.email.message)}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-extrabold text-zinc-600 uppercase tracking-[0.14em]">
                                        {t('login.passwordLabel')}
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            required
                                            {...register('password')}
                                            className={`w-full pl-10 pr-11 py-3 bg-zinc-50/70 border rounded-xl text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:ring-4 transition-all duration-200 font-mono ${
                                                errors.password
                                                    ? 'border-red-500 focus:ring-red-100'
                                                    : 'border-zinc-200 focus:border-[#C81D25] focus:ring-[#C81D25]/10'
                                            }`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#C81D25] transition-colors cursor-pointer"
                                            aria-label="Toggle password visibility"
                                        >
                                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p className="mt-1 text-xs text-red-600 font-medium">
                                            {t(errors.password.message)}
                                        </p>
                                    )}
                                </div>

                                <Button
                                    type="submit"
                                    variant="primary"
                                    fullWidth
                                    loading={loginMutation.isPending}
                                    className="bg-gradient-to-r from-[#141416] via-[#2B1216] to-[#B91C1C] hover:from-[#1D1D21] hover:via-[#3A151A] hover:to-[#C81D25] text-white font-bold py-3.5 rounded-xl shadow-[0_14px_30px_-8px_rgba(185,28,28,0.45)] active:scale-[0.985] transition-all duration-200 mt-2 text-sm tracking-wide flex items-center justify-center gap-2 border-0"
                                >
                                    <span>
                                        {loginMutation.isPending
                                            ? t('login.signingIn')
                                            : t('login.signInBtn')}
                                    </span>
                                    {!loginMutation.isPending && <ArrowRight className="w-4 h-4" />}
                                </Button>
                            </form>

                            <div className="mt-7 pt-5 border-t border-zinc-100 flex items-center justify-center gap-2 text-[11px] text-zinc-400">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                                <span>{t('login.restrictedNote')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Subtle Footer Tagline on Mobile */}
                    <p className="text-center text-[11px] text-zinc-400 lg:hidden">
                        © {new Date().getFullYear()} ITALANKA ABRASIVES (PVT) LTD. {t('login.rightsReserved')}
                    </p>
                </div>
            </div>
        </div>
    );
}
