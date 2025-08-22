import React, { useState } from 'react';
import { X, Mail, Lock, User, Building2, Globe, ChevronDown } from 'lucide-react';

interface CustomLoginProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onCreateAccount: () => void;
}

export const CustomLogin: React.FC<CustomLoginProps> = ({
  onSignIn,
  onGoogleSignIn,
  onResetPassword,
  onCreateAccount
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [language, setLanguage] = useState('fr');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);

  // Language translations
  const translations = {
    fr: {
      signIn: 'Se connecter',
      email: 'Email',
      password: 'Mot de passe',
      rememberMe: 'Se souvenir de moi',
      forgotPassword: 'Mot de passe oublié ?',
      signInButton: 'Se connecter',
      orContinueWith: 'Ou continuer avec',
      signInWithGoogle: 'Se connecter avec Google',
      dontHaveAccount: "Vous n'avez pas de compte ?",
      createAccount: 'Créer un compte',
      resetPassword: 'Réinitialiser le mot de passe',
      resetPasswordDesc: 'Entrez votre email pour recevoir un lien de réinitialisation',
      sendResetLink: 'Envoyer le lien',
      backToSignIn: 'Retour à la connexion',
      resetEmailSent: 'Un email de réinitialisation a été envoyé à votre adresse.',
      createAccountTitle: 'Créer un compte',
      firstName: 'Prénom',
      lastName: 'Nom',
      businessName: 'Nom de l\'entreprise',
      confirmPassword: 'Confirmer le mot de passe',
      createAccountButton: 'Créer le compte',
      alreadyHaveAccount: 'Vous avez déjà un compte ?',
      welcomeBack: 'Bon retour !',
      signInDesc: 'Veuillez vous connecter à votre compte.',
      createAccountDesc: 'Créez votre compte pour commencer',
      joinRevyu: 'Rejoignez Revyu aujourd\'hui',
      joinDesc: 'Commencez à collecter plus d\'avis Google avec nos jeux interactifs',
    },
    en: {
      signIn: 'Sign In',
      email: 'Email',
      password: 'Password',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot password?',
      signInButton: 'Sign In',
      orContinueWith: 'Or continue with',
      signInWithGoogle: 'Sign in with Google',
      dontHaveAccount: "Don't have an account?",
      createAccount: 'Create account',
      resetPassword: 'Reset Password',
      resetPasswordDesc: 'Enter your email to receive a reset link',
      sendResetLink: 'Send reset link',
      backToSignIn: 'Back to sign in',
      resetEmailSent: 'A reset email has been sent to your address.',
      createAccountTitle: 'Create Account',
      firstName: 'First Name',
      lastName: 'Last Name',
      businessName: 'Business Name',
      confirmPassword: 'Confirm Password',
      createAccountButton: 'Create Account',
      alreadyHaveAccount: 'Already have an account?',
      welcomeBack: 'Welcome back!',
      signInDesc: 'Please sign in to your account.',
      createAccountDesc: 'Create your account to get started',
      joinRevyu: 'Join Revyu today',
      joinDesc: 'Start collecting more Google reviews with our interactive games',
    },
    es: {
      signIn: 'Iniciar Sesión',
      email: 'Email',
      password: 'Contraseña',
      rememberMe: 'Recordarme',
      forgotPassword: '¿Olvidaste tu contraseña?',
      signInButton: 'Iniciar Sesión',
      orContinueWith: 'O continuar con',
      signInWithGoogle: 'Iniciar sesión con Google',
      dontHaveAccount: '¿No tienes una cuenta?',
      createAccount: 'Crear cuenta',
      resetPassword: 'Restablecer Contraseña',
      resetPasswordDesc: 'Ingresa tu email para recibir un enlace de restablecimiento',
      sendResetLink: 'Enviar enlace',
      backToSignIn: 'Volver al inicio de sesión',
      resetEmailSent: 'Se ha enviado un email de restablecimiento a tu dirección.',
      createAccountTitle: 'Crear Cuenta',
      firstName: 'Nombre',
      lastName: 'Apellido',
      businessName: 'Nombre de la Empresa',
      confirmPassword: 'Confirmar Contraseña',
      createAccountButton: 'Crear Cuenta',
      alreadyHaveAccount: '¿Ya tienes una cuenta?',
      welcomeBack: '¡Bienvenido de nuevo!',
      signInDesc: 'Por favor inicia sesión en tu cuenta.',
      createAccountDesc: 'Crea tu cuenta para comenzar',
      joinRevyu: 'Únete a Revyu hoy',
      joinDesc: 'Comienza a recopilar más reseñas de Google con nuestros juegos interactivos',
    }
  };

  const t = translations[language];

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    businessName: '',
    confirmPassword: ''
  });

  const [view, setView] = useState<'signin' | 'reset' | 'signup'>('signin');

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Please fill in all fields');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await onSignIn(formData.email, formData.password, rememberMe);
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email) {
      setError('Please enter your email address');
      return;
    }

    setIsLoading(true);
    setError('');
    setResetPasswordSuccess('');

    try {
      await onResetPassword(formData.email);
      setResetPasswordSuccess(t.resetEmailSent);
      setFormData({ ...formData, email: '' });
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.firstName || !formData.lastName || !formData.email || !formData.password || !formData.businessName) {
      setError('Please fill in all fields');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await onCreateAccount();
      // Redirect to sign in after successful account creation
      setView('signin');
      setFormData({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        businessName: '',
        confirmPassword: ''
      });
    } catch (err: any) {
      setError(err.message || 'Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  const languages = [
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
  ];

  const handleLanguageSelect = (langCode: string) => {
    setLanguage(langCode);
    setShowLanguageDropdown(false);
  };

  // Reset form and errors when switching views
  const switchView = (newView: 'signin' | 'reset' | 'signup') => {
    setView(newView);
    setError('');
    setResetPasswordSuccess('');
    setFormData({
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      businessName: '',
      confirmPassword: ''
    });
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[600px]">
            {/* Left Side - Branding */}
            <div className="bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] p-8 flex flex-col justify-center items-center text-center">
              <img 
                src="/revyulogo.png" 
                alt="Revyu Logo" 
                className="h-16 mb-8"
              />
              <h2 className="text-3xl font-bold text-[#2d2d2d] mb-4">
                {view === 'signup' ? t.joinRevyu : 'Revyu'}
              </h2>
              <p className="text-[#2d2d2d] text-lg opacity-80 max-w-sm">
                {view === 'signup' ? t.joinDesc : 'Gamifiez vos avis Google avec des jeux interactifs'}
              </p>
              
              {/* Decorative elements */}
              <div className="mt-8 grid grid-cols-3 gap-4 opacity-60">
                <div className="w-12 h-12 bg-white bg-opacity-30 rounded-lg flex items-center justify-center">
                  🎮
                </div>
                <div className="w-12 h-12 bg-white bg-opacity-30 rounded-lg flex items-center justify-center">
                  ⭐
                </div>
                <div className="w-12 h-12 bg-white bg-opacity-30 rounded-lg flex items-center justify-center">
                  📱
                </div>
              </div>
            </div>

            {/* Right Side - Forms */}
            <div className="p-8 flex flex-col justify-center relative">
              {/* Content Container with smooth transitions */}
              <div className="transition-all duration-300 ease-in-out">
                {view === 'signin' && (
                  <div className="animate-fade-in">
                    {/* Header */}
                    <div className="mb-8">
                      <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        {t.signIn}
                      </h1>
                      <p className="text-gray-600">
                        {t.signInDesc}
                      </p>
                    </div>

                    {/* Sign In Form */}
                    <form onSubmit={handleSignIn} className="space-y-6">
                      <div>
                        <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.email}
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="email"
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Enter your email"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.password}
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="password"
                            type="password"
                            required
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Enter your password"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <label className="flex items-center">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="w-4 h-4 text-[#C4BAD9] border-gray-300 rounded focus:ring-[#C4BAD9]"
                          />
                          <span className="ml-2 text-sm text-gray-600">{t.rememberMe}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => switchView('reset')}
                          className="text-sm text-[#C4BAD9] hover:text-[#B8A8D1] transition-colors"
                        >
                          {t.forgotPassword}
                        </button>
                      </div>

                      {error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-red-700 text-sm">{error}</p>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-white font-semibold py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Signing in...' : t.signInButton}
                      </button>
                    </form>

                    {/* Divider */}
                    <div className="my-6">
                      <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full border-t border-gray-300" />
                        </div>
                        <div className="relative flex justify-center text-sm">
                          <span className="px-2 bg-white text-gray-500">{t.orContinueWith}</span>
                        </div>
                      </div>
                    </div>

                    {/* Google Sign In */}
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="w-full flex items-center justify-center px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                      {t.signInWithGoogle}
                    </button>

                    {/* Create Account Link */}
                    <div className="mt-6 text-center">
                      <p className="text-sm text-gray-600">
                        {t.dontHaveAccount}{' '}
                        <button
                          type="button"
                          onClick={() => switchView('signup')}
                          className="text-[#C4BAD9] hover:text-[#B8A8D1] font-semibold transition-colors"
                        >
                          {t.createAccount}
                        </button>
                      </p>
                    </div>
                  </div>
                )}

                {view === 'reset' && (
                  <div className="animate-fade-in">
                    {/* Header */}
                    <div className="mb-8">
                      <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        {t.resetPassword}
                      </h1>
                      <p className="text-gray-600">
                        {t.resetPasswordDesc}
                      </p>
                    </div>

                    {/* Reset Password Form */}
                    <form onSubmit={handleResetPassword} className="space-y-6">
                      <div>
                        <label htmlFor="reset-email" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.email}
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="reset-email"
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Enter your email"
                          />
                        </div>
                      </div>

                      {error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-red-700 text-sm">{error}</p>
                        </div>
                      )}

                      {resetPasswordSuccess && (
                        <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                          <p className="text-green-700 text-sm">{resetPasswordSuccess}</p>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-white font-semibold py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Sending...' : t.sendResetLink}
                      </button>
                    </form>

                    {/* Back to Sign In */}
                    <div className="mt-6 text-center">
                      <button
                        type="button"
                        onClick={() => switchView('signin')}
                        className="text-sm text-[#C4BAD9] hover:text-[#B8A8D1] transition-colors"
                      >
                        {t.backToSignIn}
                      </button>
                    </div>
                  </div>
                )}

                {view === 'signup' && (
                  <div className="animate-fade-in">
                    {/* Header */}
                    <div className="mb-8">
                      <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        {t.createAccountTitle}
                      </h1>
                      <p className="text-gray-600">
                        {t.createAccountDesc}
                      </p>
                    </div>

                    {/* Sign Up Form */}
                    <form onSubmit={handleSignup} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="firstName" className="block text-sm font-medium text-gray-700 mb-2">
                            {t.firstName}
                          </label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                              id="firstName"
                              type="text"
                              required
                              value={formData.firstName}
                              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                              placeholder="First name"
                            />
                          </div>
                        </div>
                        <div>
                          <label htmlFor="lastName" className="block text-sm font-medium text-gray-700 mb-2">
                            {t.lastName}
                          </label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                              id="lastName"
                              type="text"
                              required
                              value={formData.lastName}
                              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                              placeholder="Last name"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="signup-email" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.email}
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="signup-email"
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Enter your email"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="businessName" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.businessName}
                        </label>
                        <div className="relative">
                          <Building2 className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="businessName"
                            type="text"
                            required
                            value={formData.businessName}
                            onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Your business name"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="signup-password" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.password}
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="signup-password"
                            type="password"
                            required
                            value={formData.password}
                            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Enter your password"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
                          {t.confirmPassword}
                        </label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                          <input
                            id="confirmPassword"
                            type="password"
                            required
                            value={formData.confirmPassword}
                            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-colors"
                            placeholder="Confirm your password"
                          />
                        </div>
                      </div>

                      {error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-red-700 text-sm">{error}</p>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-white font-semibold py-3 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Creating account...' : t.createAccountButton}
                      </button>
                    </form>

                    {/* Divider */}
                    <div className="my-6">
                      <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                          <div className="w-full border-t border-gray-300" />
                        </div>
                        <div className="relative flex justify-center text-sm">
                          <span className="px-2 bg-white text-gray-500">{t.orContinueWith}</span>
                        </div>
                      </div>
                    </div>

                    {/* Google Sign Up */}
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="w-full flex items-center justify-center px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                      {t.signInWithGoogle}
                    </button>

                    {/* Back to Sign In */}
                    <div className="mt-6 text-center">
                      <p className="text-sm text-gray-600">
                        {t.alreadyHaveAccount}{' '}
                        <button
                          type="button"
                          onClick={() => switchView('signin')}
                          className="text-[#C4BAD9] hover:text-[#B8A8D1] font-semibold transition-colors"
                        >
                          {t.signIn}
                        </button>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Language Selector - Bottom Center */}
              <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2">
                <div className="relative">
                  <button
                    onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                    className="flex items-center space-x-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors text-sm"
                  >
                    <Globe className="w-4 h-4 text-gray-600" />
                    <span className="text-gray-700">
                      {(() => {
                        const currentLang = languages.find(lang => lang.code === language) || languages[0];
                        return `${currentLang.flag} ${currentLang.name}`;
                      })()}
                    </span>
                    <ChevronDown className="w-4 h-4 text-gray-600" />
                  </button>
                  
                  {showLanguageDropdown && (
                    <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-white rounded-lg shadow-lg border border-gray-200 z-50 min-w-[140px]">
                      {languages.map((lang) => (
                        <button
                          key={lang.code}
                          onClick={() => handleLanguageSelect(lang.code)}
                          className="w-full flex items-center space-x-3 px-4 py-3 text-left hover:bg-gray-50 first:rounded-t-lg last:rounded-b-lg transition-colors"
                        >
                          <span className="text-lg">{lang.flag}</span>
                          <span className="text-sm text-gray-700">{lang.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};