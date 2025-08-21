import React from "react";
import { useNavigate } from "react-router-dom";
import { SignInPage, Testimonial } from "../components/ui/sign-in";

const testimonials: Testimonial[] = [
  {
    name: "Claire Moreau",
    role: "Manager",
    company: "Café Central",
    content: "Revyu's support team is amazing. They helped us recover our account quickly and professionally.",
    rating: 5
  },
  {
    name: "Antoine Dubois",
    role: "Owner",
    company: "Restaurant Tradition",
    content: "The security features give us peace of mind. We know our business data is safe with Revyu.",
    rating: 5
  },
  {
    name: "Isabelle Laurent",
    role: "Director",
    company: "Spa Wellness",
    content: "Password recovery was seamless. Back to collecting reviews in no time!",
    rating: 5
  }
];

export const AuthForgotPassword = (): JSX.Element => {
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
    // Simulate successful password reset request
    alert('Password reset link sent to your email!');
  };

  const handleCreateAccount = async (data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    businessName: string;
  }) => {
    // Mock account creation - replace with your actual signup logic
    console.log('Account creation requested:', data);
  };

  return (
    <SignInPage
      title="Reset Your Password"
      description="Don't worry, we'll help you get back into your account securely"
      heroImageSrc="https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=2074&q=80"
      testimonials={testimonials}
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={handleCreateAccount}
    />
  );
};