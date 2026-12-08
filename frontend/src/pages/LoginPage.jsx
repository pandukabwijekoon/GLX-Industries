import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';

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
        t('login.feat1'),
        t('login.feat2'),
        t('login.feat3'),
        t('login.feat4'),
    ];

    return (
        <div className="min-h-screen bg-[#F6F5F2] flex flex-col lg:flex-row relative overflow-x-hidden selection:bg-[#B91C1C]/15 selection:text-[#991B1B]">
            {/* Desktop Top-right Language & Currency Switcher */}
            <div className="hidden lg:block lg:absolute lg:top-5 lg:right-5 z-30">
                <LocaleCurrencySwitcher />
            </div>

            {/* Mobile Top Bar for Language & Currency Switcher (prevents any overlap) */}
            <div className="lg:hidden w-full flex items-center justify-end px-4 pt-4 pb-2 bg-[#F8F7F5] z-30">
                <LocaleCurrencySwitcher />
            </div>

            {/* Left Executive Hero Panel */}
            <div className="hidden lg:flex lg:w-[52%] xl:w-[54%] bg-gradient-to-br from-[#0F0F12] via-[#151519] to-[#1D1214] text-white p-10 xl:p-14 flex-col justify-between relative overflow-hidden border-r border-zinc-800/80">
                {/* Signature Italian Tricolor Top Accent */}
                <div className="absolute top-0 left-0 right-0 h-1 flex z-20">
                    <div className="flex-1 bg-[#009246]" />
                    <div className="flex-1 bg-white" />
                    <div className="flex-1 bg-[#C81D25]" />
                </div>

                {/* Top Brand Identity Bar */}
                <div className="z-10 flex items-center justify-between gap-4">
                    <div className="inline-flex items-center gap-3.5 bg-white/[0.04] px-4 py-2.5 rounded-xl border border-white/10">
                        <div className="w-12 h-12 rounded-lg bg-white p-1 flex items-center justify-center flex-shrink-0">
                            <img
                                src={logo}
                                className="w-full h-full object-contain"
                                alt="ITALANKA ABRASIVES Logo"
                            />
                        </div>
                        <div className="leading-tight pr-1">
                            <div className="text-sm font-black tracking-[0.16em] text-white">
                                ITALANKA ABRASIVES
                            </div>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-400">
                                (PVT) LTD · Enterprise ERP
                            </span>
                        </div>
                    </div>

                    <div className="hidden xl:inline-flex items-center px-3 py-1.5 rounded-md bg-white/[0.04] border border-white/10 text-[10px] font-semibold tracking-[0.18em] text-zinc-300 uppercase">
                        Enterprise Suite
                    </div>
                </div>

                {/* Center Hero Content */}
                <div className="space-y-8 z-10 max-w-xl my-auto py-8">
                    {/* Italian Craftsmanship Bar */}
                    <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded-md bg-white/[0.04] border border-white/10">
                        <span className="inline-flex items-center h-2.5 w-6 rounded-[2px] overflow-hidden flex-shrink-0">
                            <span className="flex-1 h-full bg-[#009246]" />
                            <span className="flex-1 h-full bg-white" />
                            <span className="flex-1 h-full bg-[#C81D25]" />
                        </span>
                        <span className="text-xs font-medium tracking-wide text-zinc-200 italic">
                            Technologia abrasiva al servizio della perfezione
                        </span>
                    </div>

                    <div className="space-y-4">
                        <h1 className="text-4xl xl:text-[44px] font-black tracking-tight leading-[1.1] text-white">
                            {t('login.heroTitle')}
                        </h1>
                        <p className="text-zinc-400 text-[15px] leading-relaxed max-w-lg font-normal">
                            {t('login.heroSubtitle')}
                        </p>
                    </div>

                    {/* Executive Capabilities List */}
                    <div className="bg-white/[0.03] border border-white/10 rounded-xl divide-y divide-white/[0.07]">
                        {features.map((feat, idx) => (
                            <div
                                key={idx}
                                className="flex items-center gap-4 px-5 py-3.5"
                            >
                                <span className="text-[11px] font-bold tracking-[0.16em] text-[#DC2626] font-mono w-6 flex-shrink-0">
                                    0{idx + 1}
                                </span>
                                <span className="text-sm text-zinc-200 font-medium tracking-[0.01em]">
                                    {feat}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* Executive Key Specifications */}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-4 py-3">
                            <div className="text-sm font-bold text-white tracking-tight">Real-Time</div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">POS & Stock Control</div>
                        </div>
                        <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-4 py-3">
                            <div className="text-sm font-bold text-white tracking-tight">EN · IT</div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">Full Localization</div>
                        </div>
                        <div className="rounded-lg bg-white/[0.03] border border-white/[0.08] px-4 py-3">
                            <div className="text-sm font-bold text-white tracking-tight">EUR €+</div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">Multi-Currency ERP</div>
                        </div>
                    </div>
                </div>

                {/* Footer Copyright */}
                <div className="z-10 flex items-center justify-between text-xs text-zinc-500 font-medium pt-4 border-t border-white/[0.08]">
                    <span>
                        © {new Date().getFullYear()} ITALANKA ABRASIVES (PVT) LTD. {t('login.rightsReserved')}
                    </span>
                    <span className="text-[10px] text-zinc-500 tracking-[0.2em] uppercase">
                        Precision · Quality · Excellence
                    </span>
                </div>
            </div>

            {/* Right Executive Sign-In Panel */}
            <div className="w-full flex-1 lg:w-[48%] xl:w-[46%] flex items-center justify-center px-5 pb-10 pt-3 sm:p-10 lg:p-12 z-10 bg-[#F8F7F5]">
                <div className="w-full max-w-[440px] space-y-5">
                    {/* Mobile Brand Header */}
                    <div className="text-center lg:hidden space-y-2 pt-2">
                        <div className="inline-flex items-center justify-center w-20 h-20 bg-white rounded-2xl mb-1 border border-zinc-200 shadow-xs p-1.5 overflow-hidden">
                            <img src={logo} className="w-full h-full object-contain" alt="ITALANKA ABRASIVES Logo" />
                        </div>
                        <h2 className="text-xl font-black tracking-[0.14em] text-zinc-900">
                            ITALANKA ABRASIVES
                        </h2>
                        <p className="text-xs font-medium text-zinc-500 italic">
                            Technologia abrasiva al servizio della perfezione
                        </p>
                    </div>

                    {/* Executive Login Card */}
                    <div className="bg-white border border-zinc-200/90 shadow-[0_20px_50px_-20px_rgba(15,15,18,0.12)] rounded-2xl relative overflow-hidden">
                        {/* Italian Tricolor Accent Top Bar */}
                        <div className="h-1 w-full flex">
                            <div className="flex-1 bg-[#009246]" />
                            <div className="flex-1 bg-zinc-100" />
                            <div className="flex-1 bg-[#C81D25]" />
                        </div>

                        <div className="p-6 sm:p-9">
                            {/* Brand Emblem + Title */}
                            <div className="flex items-center gap-4 mb-6 pb-5 border-b border-zinc-100">
                                <div className="hidden lg:flex w-16 h-16 rounded-xl bg-white border border-zinc-200 p-1.5 items-center justify-center flex-shrink-0">
                                    <img
                                        src={logo}
                                        className="w-full h-full object-contain"
                                        alt="ITALANKA ABRASIVES"
                                    />
                                </div>
                                <div>
                                    <span className="inline-block text-[10px] font-bold uppercase tracking-[0.2em] text-[#B91C1C] mb-0.5">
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
                                    <label className="block text-[11px] font-bold text-zinc-600 uppercase tracking-[0.14em]">
                                        {t('login.emailLabel')}
                                    </label>
                                    <input
                                        type="email"
                                        placeholder={t('login.emailPlaceholder')}
                                        required
                                        {...register('email')}
                                        className={`w-full px-4 py-3 bg-zinc-50/70 border rounded-xl text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:ring-2 transition-all duration-150 ${
                                            errors.email
                                                ? 'border-red-500 focus:ring-red-100'
                                                : 'border-zinc-200 focus:border-zinc-900 focus:ring-zinc-900/10'
                                        }`}
                                    />
                                    {errors.email && (
                                        <p className="mt-1 text-xs text-red-600 font-medium">
                                            {t(errors.email.message)}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-[11px] font-bold text-zinc-600 uppercase tracking-[0.14em]">
                                        {t('login.passwordLabel')}
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            required
                                            {...register('password')}
                                            className={`w-full pl-4 pr-11 py-3 bg-zinc-50/70 border rounded-xl text-sm text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:outline-none focus:ring-2 transition-all duration-150 font-mono ${
                                                errors.password
                                                    ? 'border-red-500 focus:ring-red-100'
                                                    : 'border-zinc-200 focus:border-zinc-900 focus:ring-zinc-900/10'
                                            }`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-800 transition-colors cursor-pointer"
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
                                    className="!bg-[#141416] hover:!bg-[#B91C1C] !text-white font-bold py-3.5 rounded-xl shadow-sm hover:shadow-md active:scale-[0.99] transition-all duration-200 mt-2 text-sm tracking-wide flex items-center justify-center gap-2 !border-0"
                                >
                                    <span>
                                        {loginMutation.isPending
                                            ? t('login.signingIn')
                                            : t('login.signInBtn')}
                                    </span>
                                    {!loginMutation.isPending && <ArrowRight className="w-4 h-4" />}
                                </Button>
                            </form>

                            <p className="mt-7 pt-5 border-t border-zinc-100 text-center text-[11px] text-zinc-400">
                                {t('login.restrictedNote')}
                            </p>
                        </div>
                    </div>

                    {/* Footer on Mobile */}
                    <p className="text-center text-[11px] text-zinc-400 lg:hidden">
                        © {new Date().getFullYear()} ITALANKA ABRASIVES (PVT) LTD. {t('login.rightsReserved')}
                    </p>
                </div>
            </div>
        </div>
    );
}
