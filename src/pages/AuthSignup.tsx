import React from "react";
import { useNavigate } from "react-router-dom";
import { CustomLogin } from "../components/ui/custom-login";

export const AuthSignup = (): JSX.Element => {
  const navigate = useNavigate();

  const handleSignIn = async (email: string, password: string, rememberMe: boolean) => {
    // Mock authentication - replace with your actual auth logic
    if (email === 'demo@revyu.com' && password === 'password') {
      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem('authToken', 'mock-token');
      navigate('/');
    } else {
      throw new Error('Invalid credentials. Use demo@revyu.com / password');
    }
  };

  const handleGoogleSignIn = async () => {
    // Mock Google sign in - replace with your actual Google auth logic
    sessionStorage.setItem('authToken', 'mock-google-token');
    navigate('/');
  };

  const handleResetPassword = async (email: string) => {
    // Mock password reset - replace with your actual reset logic
    console.log('Password reset requested for:', email);
  };

  const handleCreateAccount = () => {
    // For now, just show an alert - you can implement a proper signup form later
    alert('Account creation form would open here. For demo, use demo@revyu.com / password to sign in.');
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