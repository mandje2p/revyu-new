import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CustomLogin } from "../components/ui/custom-login";
import { useAuth } from "../hooks/useAuth";

export const AuthLanding = (): JSX.Element => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, signInWithGoogle, forgotPassword } = useAuth();

  const getSafeRedirectPath = (): string => {
    const candidate = (location.state as any)?.from?.pathname;
    if (typeof candidate !== "string") return "/";
    if (!candidate.startsWith("/")) return "/";
    if (candidate.startsWith("//")) return "/";
    if (candidate.includes("://")) return "/";
    if (candidate.includes("\\") || candidate.includes("\n") || candidate.includes("\r")) return "/";
    return candidate;
  };

  const handleSignIn = async (email: string, password: string, rememberMe: boolean) => {
    await login(email, password, rememberMe);
    const from = getSafeRedirectPath();
    navigate(from, { replace: true });
  };

  const handleGoogleSignIn = async () => {
    const from = getSafeRedirectPath();
    sessionStorage.setItem("revyu_oauth_redirect", from);
    await signInWithGoogle(true);
  };

  const handleResetPassword = async (email: string) => {
    await forgotPassword(email);
  };

  const handleCreateAccount = () => {
    navigate('/auth/signup');
  };

  return (
    <CustomLogin
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={handleCreateAccount}
    />
  );
};
