import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { EyeIcon, EyeOffIcon, UserIcon, MailIcon, LockIcon, BuildingIcon, ArrowLeftIcon } from "lucide-react";
import { BackgroundGradientAnimation } from "../components/ui/background-gradient-animation";

export const AuthSignup = (): JSX.Element => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
    acceptTerms: false
  });

  const [errors, setErrors] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
    acceptTerms: '',
    general: ''
  });

  const [success, setSuccess] = useState('');

  // Form validation
  const validateForm = () => {
    const newErrors = {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      businessName: '',
      acceptTerms: '',
      general: ''
    };

    // First name validation
    if (!formData.firstName.trim()) {
      newErrors.firstName = 'First name is required';
    }

    // Last name validation
    if (!formData.lastName.trim()) {
      newErrors.lastName = 'Last name is required';
    }

    // Email validation
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Business name validation
    if (!formData.businessName.trim()) {
      newErrors.businessName = 'Business name is required';
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
      newErrors.password = 'Password must contain uppercase, lowercase, and number';
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Please confirm your password';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    // Terms validation
    if (!formData.acceptTerms) {
      newErrors.acceptTerms = 'You must accept the terms and conditions';
    }

    setErrors(newErrors);
    return Object.values(newErrors).every(error => !error);
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear specific field error when user starts typing
    if (errors[field as keyof typeof errors]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    setErrors({
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      businessName: '',
      acceptTerms: '',
      general: ''
    });
    setSuccess('');

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setSuccess('Account created successfully! Redirecting to login...');
      setTimeout(() => {
        navigate('/auth/login');
      }, 1500);
    } catch (error) {
      setErrors(prev => ({
        ...prev,
        general: 'An error occurred while creating your account. Please try again.'
      }));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <BackgroundGradientAnimation
      gradientBackgroundStart="rgb(196, 186, 217)"
      gradientBackgroundEnd="rgb(222, 215, 238)"
      firstColor="196, 186, 217"
      secondColor="184, 168, 209"
      thirdColor="238, 230, 250"
      fourthColor="200, 180, 220"
      fifthColor="220, 200, 240"
      pointerColor="180, 160, 200"
      containerClassName="min-h-screen"
    >
      <div className="min-h-screen flex items-center justify-center p-4 relative z-10">
        <div className="w-full max-w-md">
          {/* Back Button */}
          <div className="mb-6">
            <Button
              onClick={() => navigate('/auth')}
              variant="ghost"
              className="text-[#6b7280] hover:text-[#2d2d2d] p-2"
            >
              <ArrowLeftIcon className="w-4 h-4 mr-2" />
              Back
            </Button>
          </div>

          {/* Logo */}
          <div className="text-center mb-8">
            <img
              className="w-[160px] h-auto object-contain mx-auto"
              alt="Revyu Logo"
              src="/revyulogo.png"
            />
          </div>

          {/* Signup Form Card */}
          <Card className="bg-white rounded-[20px] shadow-2xl border-0">
            <CardContent className="p-8">
              <div className="text-center mb-6">
                <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-2">
                  Create Your Account
                </h2>
                <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal">
                  Start collecting reviews with gamification
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Name Fields */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[#2d2d2d] text-[12px] font-medium block mb-2">
                      First Name
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                      <input
                        type="text"
                        value={formData.firstName}
                        onChange={(e) => handleInputChange('firstName', e.target.value)}
                        className={`w-full pl-10 pr-4 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                          errors.firstName ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="John"
                        disabled={isLoading}
                      />
                    </div>
                    {errors.firstName && (
                      <p className="text-red-600 text-[11px] mt-1">{errors.firstName}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[#2d2d2d] text-[12px] font-medium block mb-2">
                      Last Name
                    </label>
                    <div className="relative">
                      <UserIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                      <input
                        type="text"
                        value={formData.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                        className={`w-full pl-10 pr-4 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                          errors.lastName ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="Doe"
                        disabled={isLoading}
                      />
                    </div>
                    {errors.lastName && (
                      <p className="text-red-600 text-[11px] mt-1">{errors.lastName}</p>
                    )}
                  </div>
                </div>

                {/* Business Name */}
                <div>
                  <label className="text-[#2d2d2d] text-[12px] font-medium block mb-2">
                    Business Name
                  </label>
                  <div className="relative">
                    <BuildingIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                    <input
                      type="text"
                      value={formData.businessName}
                      onChange={(e) => handleInputChange('businessName', e.target.value)}
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                        errors.businessName ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Your Business Name"
                      disabled={isLoading}
                    />
                  </div>
                  {errors.businessName && (
                    <p className="text-red-600 text-[12px] mt-1">{errors.businessName}</p>
                  )}
                </div>

                {/* Email Field */}
                <div>
                  <label className="text-[#2d2d2d] text-[12px] font-medium block mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <MailIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                      className={`w-full pl-10 pr-4 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                        errors.email ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="john@example.com"
                      disabled={isLoading}
                    />
                  </div>
                  {errors.email && (
                    <p className="text-red-600 text-[12px] mt-1">{errors.email}</p>
                  )}
                </div>

                {/* Password Field */}
                <div>
                  <label className="text-[#2d2d2d] text-[12px] font-medium block mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <LockIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      onChange={(e) => handleInputChange('password', e.target.value)}
                      className={`w-full pl-10 pr-12 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                        errors.password ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Enter your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#6b7280] hover:text-[#2d2d2d] transition-colors duration-200"
                      disabled={isLoading}
                    >
                      {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-red-600 text-[12px] mt-1">{errors.password}</p>
                  )}
                </div>

                {/* Confirm Password Field */}
                <div>
                  <label className="text-[#2d2d2d] text-[12px] font-medium block mb-2">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <LockIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword}
                      onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                      className={`w-full pl-10 pr-12 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                        errors.confirmPassword ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="Confirm your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#6b7280] hover:text-[#2d2d2d] transition-colors duration-200"
                      disabled={isLoading}
                    >
                      {showConfirmPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="text-red-600 text-[12px] mt-1">{errors.confirmPassword}</p>
                  )}
                </div>

                {/* Terms and Conditions */}
                <div>
                  <div className="flex items-start space-x-3">
                    <input
                      type="checkbox"
                      id="acceptTerms"
                      checked={formData.acceptTerms}
                      onChange={(e) => handleInputChange('acceptTerms', e.target.checked)}
                      className="mt-1 w-4 h-4 text-[#C4BAD9] border-gray-300 rounded focus:ring-[#C4BAD9] focus:ring-2"
                      disabled={isLoading}
                    />
                    <label htmlFor="acceptTerms" className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                      I agree to the{' '}
                      <a href="#" className="text-[#C4BAD9] hover:underline">Terms of Service</a>
                      {' '}and{' '}
                      <a href="#" className="text-[#C4BAD9] hover:underline">Privacy Policy</a>
                    </label>
                  </div>
                  {errors.acceptTerms && (
                    <p className="text-red-600 text-[12px] mt-1">{errors.acceptTerms}</p>
                  )}
                </div>

                {/* Error Messages */}
                {errors.general && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-700 text-[12px]">{errors.general}</p>
                  </div>
                )}

                {/* Success Message */}
                {success && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-green-700 text-[12px]">{success}</p>
                  </div>
                )}

                {/* Submit Button */}
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] font-semibold py-3 rounded-lg text-[16px] mt-6 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="w-4 h-4 border-2 border-[#2d2d2d] border-t-transparent rounded-full animate-spin mr-2"></div>
                      Creating Account...
                    </div>
                  ) : (
                    'Create Account'
                  )}
                </Button>
              </form>

              {/* Login Link */}
              <div className="text-center mt-6">
                <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                  Already have an account?{' '}
                  <button
                    onClick={() => navigate('/auth/login')}
                    className="text-[#C4BAD9] hover:underline font-medium transition-all duration-200"
                    disabled={isLoading}
                  >
                    Sign in here
                  </button>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="text-center mt-6">
            <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
              Secure registration powered by industry-standard encryption
            </p>
          </div>
        </div>
      </div>
    </BackgroundGradientAnimation>
  );
};