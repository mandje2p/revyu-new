import React from "react";
import { useNavigate } from "react-router-dom";
import { SignInPage, Testimonial } from "../components/ui/sign-in";

const testimonials: Testimonial[] = [
  {
    name: "Lucas Petit",
    role: "Founder",
    company: "Bistro Modern",
    content: "Setting up Revyu was incredibly easy. Within a week, we saw a 300% increase in Google reviews!",
    rating: 5
  },
  {
    name: "Emma Roux",
    role: "Marketing Manager",
    company: "Boutique Élégance",
    content: "Our customers love the interactive games. It's made review collection fun and engaging.",
    rating: 5
  },
  {
    name: "Thomas Blanc",
    role: "Owner",
    company: "Salon de Thé Rose",
    content: "The analytics dashboard gives us great insights. We can see exactly how our review strategy is performing.",
    rating: 5
  }
];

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

  const handleCreateAccount = async (data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    businessName: string;
  }) => {
    // Mock account creation - replace with your actual signup logic
    console.log('Account creation requested:', data);
    // Simulate successful account creation
    alert('Account created successfully! You can now sign in.');
  };

  return (
    <SignInPage
      title="Start Your Journey"
      description="Join thousands of businesses using Revyu to boost their online reputation"
      heroImageSrc="https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=2074&q=80"
      testimonials={testimonials}
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={handleCreateAccount}
    />
  );
};