import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { EyeIcon, EyeOffIcon, MailIcon, LockIcon, ArrowLeftIcon } from "lucide-react";
import { BackgroundGradientAnimation } from "../components/ui/background-gradient-animation";

export const AuthLogin = (): JSX.Element => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });

  const [errors, setErrors] = useState({
    email: '',
    password: '',
    general: ''
  });

  const [success, setSuccess] = useState('');

  // Form validation
  const validateForm = () => {
    const newErrors = {
      email: '',
      password: '',
      general: ''
    };

    // Email validation
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Password validation
    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return !newErrors.email && !newErrors.password;
  };

  const handleInputChange = (field: string, value: string) => {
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
    setErrors({ email: '', password: '', general: '' });
    setSuccess('');

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Mock authentication logic
      if (formData.email === 'demo@revyu.com' && formData.password === 'password') {
        setSuccess('Login successful! Redirecting...');
        setTimeout(() => {
          navigate('/');
        }, 1000);
      } else {
        setErrors(prev => ({
          ...prev,
          general: 'Invalid email or password. Please try again.'
        }));
      }
    } catch (error) {
      setErrors(prev => ({
        ...prev,
        general: 'An error occurred. Please try again later.'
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

          {/* Login Form Card */}
          <Card className="bg-white rounded-[20px] shadow-2xl border-0">
            <CardContent className="p-8">
              <div className="text-center mb-6">
                <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-2">
                  Welcome Back
                </h2>
                <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal">
                  Sign in to your Revyu account
                </p>
              </div>

              {/* Demo Credentials Info */}
              <div className="mb-6 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-blue-800 text-[12px] font-medium mb-1">Demo Credentials:</p>
                <p className="text-blue-700 text-[11px]">Email: demo@revyu.com</p>
                <p className="text-blue-700 text-[11px]">Password: password</p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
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
                      placeholder="Enter your email"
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

                {/* Remember Me & Forgot Password */}
                <div className="flex items-center justify-between">
                  <label className="flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 text-[#C4BAD9] border-gray-300 rounded focus:ring-[#C4BAD9] focus:ring-2"
                      disabled={isLoading}
                    />
                    <span className="ml-2 text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                      Remember me
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => navigate('/auth/forgot-password')}
                    className="text-[#C4BAD9] text-[12px] [font-family:'Inter',Helvetica] font-normal hover:underline transition-all duration-200"
                    disabled={isLoading}
                  >
                    Forgot password?
                  </button>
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
                      Signing In...
                    </div>
                  ) : (
                    'Sign In'
                  )}
                </Button>
              </form>

              {/* Sign Up Link */}
              <div className="text-center mt-6">
                <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                  Don't have an account?{' '}
                  <button
                    onClick={() => navigate('/auth/signup')}
                    className="text-[#C4BAD9] hover:underline font-medium transition-all duration-200"
                    disabled={isLoading}
                  >
                    Sign up here
                  </button>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="text-center mt-6">
            <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
              Secure login powered by industry-standard encryption
            </p>
          </div>
        </div>
      </div>
    </BackgroundGradientAnimation>
  );
};