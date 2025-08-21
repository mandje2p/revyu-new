import React from "react";
import { useNavigate } from "react-router-dom";
import { SignInPage, Testimonial } from "../components/ui/sign-in";

const testimonials: Testimonial[] = [
  {
    name: "Marie Dubois",
    role: "Owner",
    company: "Café de la Paix",
    content: "Revyu has transformed how we collect reviews. Our Google rating went from 4.2 to 4.8 in just 3 months!",
    rating: 5
  },
  {
    name: "Pierre Martin",
    role: "Manager",
    company: "Restaurant Le Gourmet",
    content: "The gamification approach is brilliant. Customers love the wheel game and we get authentic reviews.",
    rating: 5
  },
  {
    name: "Sophie Bernard",
    role: "Director",
    company: "Hotel Belle Vue",
    content: "Easy to set up, great results. Our review volume increased by 400% and staff love using it.",
    rating: 5
  }
];

export const AuthLanding = (): JSX.Element => {
  const navigate = useNavigate();

  const handleSignIn = async (email: string, password: string, rememberMe: boolean) => {
    // Mock authentication - replace with your actual auth logic
    if (email === 'demo@revyu.com' && password === 'password') {
      // Store token based on remember me preference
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
    // In real implementation, you would call your API here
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
    // In real implementation, you would call your API here
  };

  return (
    <SignInPage
      title="Welcome to Revyu"
      description="Gamify your customer reviews and boost your business with interactive games"
      heroImageSrc="https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=2074&q=80"
      testimonials={testimonials}
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={handleCreateAccount}
    />
  );
};