import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Eye, EyeOff } from 'lucide-react';

import { authApi } from '../features/auth/authApi';
import { loginSchema } from '../features/auth/authSchemas';
import logo from '../assets/logo.jpg';
import blueprintImage from '../assets/lorry_body_blueprint.png';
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
        <div className="min-h-screen bg-slate-50 flex relative overflow-hidden">
            {/* Top-right Language & Currency Switcher on Login Page */}
            <div className="absolute top-4 right-4 z-30">
                <LocaleCurrencySwitcher />
            </div>

            <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-200/20 rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute bottom-1/4 -right-20 w-[450px] h-[450px] bg-emerald-100/20 rounded-full blur-3xl pointer-events-none"></div>

            {/* Left Side Panel */}
            <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-12 flex-col justify-between relative overflow-hidden">
                <div className="absolute inset-0 opacity-15 flex items-center justify-center pointer-events-none">
                    <img
                        src={blueprintImage}
                        className="w-[500px] h-[500px] object-contain rotate-6"
                        alt="Blueprint"
                    />
                </div>

                <div className="z-10">
                    <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
                        <img src={logo} className="w-5 h-5 object-contain rounded-md" alt="Logo" />
                        <span className="text-sm font-bold tracking-wider">GLX Industries</span>
                    </div>
                </div>

                <div className="space-y-6 z-10 max-w-lg">
                    <h1 className="text-4xl xl:text-5xl font-black tracking-tight leading-tight bg-gradient-to-r from-white via-indigo-100 to-emerald-200 bg-clip-text text-transparent">
                        {t('login.heroTitle')}
                    </h1>
                    <p className="text-slate-300 text-base leading-relaxed">
                        {t('login.heroSubtitle')}
                    </p>

                    <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 space-y-3.5 shadow-xl">
                        {features.map((feat, idx) => (
                            <div key={idx} className="flex items-center gap-3">
                                <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold flex-shrink-0">
                                    ✓
                                </div>
                                <span className="text-sm text-slate-200 font-medium">{feat}</span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="z-10 text-xs text-slate-500 font-medium">
                    © {new Date().getFullYear()} GLX Industries. {t('login.rightsReserved')}
                </div>
            </div>

            {/* Right Side Panel - Login Form */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 z-10 bg-gradient-to-br from-indigo-50/20 via-white to-emerald-50/15">
                <div className="w-full max-w-md space-y-8">
                    <div className="text-center lg:hidden space-y-2 pt-6">
                        <div className="inline-flex items-center justify-center w-12 h-12 bg-white rounded-xl mb-2 border border-slate-200 overflow-hidden">
                            <img src={logo} className="w-10 h-10 object-contain" alt="Logo" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800">GLX Industries</h2>
                        <p className="text-sm text-slate-500">{t('login.mobileSubtitle')}</p>
                    </div>

                    <div className="p-6 sm:p-8 backdrop-blur-xl bg-white/70 border border-slate-200/80 shadow-[0_30px_70px_rgba(99,_102,_241,_0.08)] rounded-3xl relative overflow-hidden">
                        <div className="absolute -top-10 -right-10 w-24 h-24 bg-indigo-600/10 rounded-full blur-2xl"></div>

                        <div className="mb-6">
                            <h2 className="text-3xl font-black text-slate-800 tracking-tight">
                                {t('login.signInTitle')}
                            </h2>
                            <p className="text-sm text-slate-400 mt-1">
                                {t('login.signInSubtitle')}
                            </p>
                        </div>

                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                                    {t('login.emailLabel')}
                                </label>
                                <input
                                    type="email"
                                    placeholder={t('login.emailPlaceholder')}
                                    required
                                    {...register('email')}
                                    className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition duration-200 ${
                                        errors.email
                                            ? 'border-red-500 focus:ring-red-200'
                                            : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                                    }`}
                                />
                                {errors.email && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {t(errors.email.message)}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                                    {t('login.passwordLabel')}
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="••••••••"
                                        required
                                        {...register('password')}
                                        className={`w-full px-4 py-2.5 border rounded-xl focus:outline-none focus:ring-2 transition duration-200 font-mono ${
                                            errors.password
                                                ? 'border-red-500 focus:ring-red-200'
                                                : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-100'
                                        }`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {t(errors.password.message)}
                                    </p>
                                )}
                            </div>

                            <Button
                                type="submit"
                                variant="primary"
                                fullWidth
                                loading={loginMutation.isPending}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-indigo-600/25 active:scale-[0.98] transition-all duration-150 mt-4 text-sm tracking-wide"
                            >
                                {loginMutation.isPending
                                    ? t('login.signingIn')
                                    : t('login.signInBtn')}
                            </Button>
                        </form>

                        <p className="text-[11px] text-center text-slate-400 mt-6">
                            {t('login.restrictedNote')}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
