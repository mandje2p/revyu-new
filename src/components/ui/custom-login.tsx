import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';

interface CustomLoginProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onCreateAccount: () => void;
}

interface Review {
  id: number;
  name: string;
  handle: string;
  avatar: string;
  content: string;
}

export const CustomLogin: React.FC<CustomLoginProps> = ({
  onSignIn,
  onGoogleSignIn,
  onResetPassword,
  onCreateAccount,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState('');
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);

  // Avis rotatifs avec données d'exemple
  const reviews: Review[] = [
    {
      id: 1,
      name: "Sarah Mitchell",
      handle: "@sarahmitchell",
      company: "Bloom Coffee Roasters",
      text: "Revyu transformed our customer engagement completely. We went from 2-3 reviews per month to over 50, and our Google rating jumped from 4.1 to 4.8 stars!",
      image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
      avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
      content: "Revyu transformed our customer engagement completely. We went from 2-3 reviews per month to over 50, and our Google rating jumped from 4.1 to 4.8 stars!"
    },
    {
      id: 2,
      name: "Pierre Martin",
      handle: "@pierrecoiffure",
      content: "Incroyable ! Mes clients s'amusent avec les jeux et laissent naturellement des avis positifs. Mon salon n'a jamais eu autant de visibilité sur Google.",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face&auto=format&q=80"
    },
    {
      id: 3,
      name: "Emily Rodriguez",
      handle: "@emilydesigns",
      company: "Artisan Jewelry Studio",
      text: "I was skeptical at first, but Revyu delivered amazing results. My customers love the interactive experience, and I've seen a 40% increase in positive reviews within just two months.",
      image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
      content: "I was skeptical at first, but Revyu delivered amazing results. My customers love the interactive experience, and I've seen a 40% increase in positive reviews within just two months."
    }
  ];

  // Rotation automatique des avis toutes les 4 secondes
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentReviewIndex((prevIndex) => (prevIndex + 1) % reviews.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [reviews.length]);

  const [language, setLanguage] = useState('fr');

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await onSignIn(email, password, rememberMe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsLoading(true);

    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion Google');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError('Veuillez entrer votre adresse email');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      await onResetPassword(email);
      alert('Un lien de réinitialisation a été envoyé à votre email');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la réinitialisation');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center p-4">
      {/* Container principal avec bordure arrondie */}
      <div className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl overflow-hidden flex">
        
        {/* Section gauche - Formulaire de connexion */}
        <div className="flex-1 p-12 flex flex-col justify-center">
          {/* Logo Revyu centré */}
          <div className="flex justify-center mb-8">
            <img 
              src="/revyulogo.png" 
              alt="Revyu Logo" 
              className="h-12 w-auto object-contain"
            />
          </div>

          {/* Formulaire */}
          <form onSubmit={handleSubmit} className="space-y-6 max-w-md mx-auto w-full">
            {/* Champ Email avec bordure gris clair */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
                placeholder="Enter your email address"
                required
              />
            </div>

            {/* Champ Password avec bordure gris clair */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 pr-12"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Options et lien de réinitialisation */}
            <div className="flex items-center justify-between">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                />
                <span className="ml-2 text-sm text-gray-600">Keep me signed in</span>
              </label>
              <button
                type="button"
                onClick={handleResetPassword}
                className="text-sm text-purple-600 hover:text-purple-800 transition-colors"
                disabled={isLoading}
              >
                Reset password
              </button>
            </div>

            {/* Message d'erreur */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-600">{error}</p>
              </div>
            )}

            {/* Bouton Sign In avec style "Create Game" */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Signing In...' : 'Sign In'}
            </button>

            {/* Séparateur */}
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">Or continue with</span>
              </div>
            </div>

            {/* Bouton Google avec style "Create Game" */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              <span>Continue with Google</span>
            </button>

            {/* Lien de création de compte avec couleur violette */}
            <div className="text-center">
              <span className="text-sm text-gray-600">New to our platform? </span>
              <button
                type="button"
                onClick={onCreateAccount}
                className="text-sm text-purple-600 hover:text-purple-800 font-medium transition-colors"
              >
                Create Account
              </button>
            </div>
          </form>
        </div>

        {/* Section droite - Avis avec bordure arrondie */}
        <div className="flex-1 relative overflow-hidden rounded-r-3xl">
          {/* Image de fond avec dégradé */}
          <div 
            className="absolute inset-0 bg-gradient-to-br from-purple-600 via-blue-600 to-pink-600"
            style={{
              backgroundImage: 'url("https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=2000&q=80")',
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-600/80 via-blue-600/80 to-pink-600/80"></div>
          </div>

          {/* Bouton de fermeture */}
          <button className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors z-10">
            <X className="w-6 h-6" />
          </button>

          {/* Container des avis avec animation fade in */}
          <div className="absolute bottom-8 left-8 right-8 space-y-4">
            {reviews.map((review, index) => (
              <div
                key={review.id}
                className={`bg-white/20 backdrop-blur-md rounded-2xl p-6 border border-white/30 transition-all duration-1000 transform ${
                  index === currentReviewIndex 
                    ? 'opacity-100 translate-y-0 scale-100' 
                    : 'opacity-0 translate-y-4 scale-95 absolute'
                }`}
                style={{
                  animation: index === currentReviewIndex ? 'fadeSlideIn 1s ease-out' : 'none'
                }}
              >
                <div className="flex items-start space-x-4">
                  <img
                    src={review.avatar}
                    alt={review.name}
                    className="w-12 h-12 rounded-full border-2 border-white/50"
                  />
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="text-white font-medium">{review.name}</span>
                      <span className="text-white/70 text-sm">{review.handle}</span>
                    </div>
                    <p className="text-white/90 text-sm leading-relaxed">
                      {review.content}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Indicateurs de pagination */}
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
            {reviews.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentReviewIndex(index)}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === currentReviewIndex 
                    ? 'bg-white scale-125' 
                    : 'bg-white/50 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};