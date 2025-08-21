import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { MailIcon, ArrowLeftIcon, CheckCircleIcon } from "lucide-react";
import { BackgroundGradientAnimation } from "../components/ui/background-gradient-animation";

export const AuthForgotPassword = (): JSX.Element => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);
  
  const [formData, setFormData] = useState({
    email: ''
  });

  const [errors, setErrors] = useState({
    email: '',
    general: ''
  });

  // Form validation
  const validateForm = () => {
    const newErrors = {
      email: '',
      general: ''
    };

    // Email validation
    if (!formData.email) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    setErrors(newErrors);
    return !newErrors.email;
  };

  const handleInputChange = (value: string) => {
    setFormData({ email: value });
    
    // Clear error when user starts typing
    if (errors.email) {
      setErrors({ email: '', general: '' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    setErrors({ email: '', general: '' });

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setIsEmailSent(true);
    } catch (error) {
      setErrors({
        email: '',
        general: 'An error occurred while sending the reset email. Please try again.'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendEmail = async () => {
    setIsLoading(true);
    
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Reset to show success message again
      setIsEmailSent(true);
    } catch (error) {
      setErrors({
        email: '',
        general: 'Failed to resend email. Please try again.'
      });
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
              onClick={() => navigate('/auth/login')}
              variant="ghost"
              className="text-[#6b7280] hover:text-[#2d2d2d] p-2"
            >
              <ArrowLeftIcon className="w-4 h-4 mr-2" />
              Back to Login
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

          {/* Forgot Password Card */}
          <Card className="bg-white rounded-[20px] shadow-2xl border-0">
            <CardContent className="p-8">
              {!isEmailSent ? (
                <>
                  {/* Header */}
                  <div className="text-center mb-6">
                    <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-2">
                      Forgot Password?
                    </h2>
                    <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal">
                      Enter your email address and we'll send you a link to reset your password.
                    </p>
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
                          onChange={(e) => handleInputChange(e.target.value)}
                          className={`w-full pl-10 pr-4 py-3 border rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent transition-all duration-200 ${
                            errors.email ? 'border-red-500' : 'border-gray-300'
                          }`}
                          placeholder="Enter your email address"
                          disabled={isLoading}
                        />
                      </div>
                      {errors.email && (
                        <p className="text-red-600 text-[12px] mt-1">{errors.email}</p>
                      )}
                    </div>

                    {/* Error Messages */}
                    {errors.general && (
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-red-700 text-[12px]">{errors.general}</p>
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
                          Sending Reset Link...
                        </div>
                      ) : (
                        'Send Reset Link'
                      )}
                    </Button>
                  </form>

                  {/* Back to Login Link */}
                  <div className="text-center mt-6">
                    <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                      Remember your password?{' '}
                      <button
                        onClick={() => navigate('/auth/login')}
                        className="text-[#C4BAD9] hover:underline font-medium transition-all duration-200"
                        disabled={isLoading}
                      >
                        Sign in here
                      </button>
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Success State */}
                  <div className="text-center">
                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircleIcon className="w-8 h-8 text-green-600" />
                    </div>
                    
                    <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-2">
                      Check Your Email
                    </h2>
                    
                    <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mb-6">
                      We've sent a password reset link to:
                    </p>
                    
                    <div className="bg-gray-50 rounded-lg p-3 mb-6">
                      <p className="text-[#2d2d2d] text-[14px] font-medium">
                        {formData.email}
                      </p>
                    </div>
                    
                    <div className="space-y-4 text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal mb-6">
                      <p>• Click the link in the email to reset your password</p>
                      <p>• The link will expire in 24 hours</p>
                      <p>• Check your spam folder if you don't see the email</p>
                    </div>

                    {/* Action Buttons */}
                    <div className="space-y-3">
                      <Button
                        onClick={handleResendEmail}
                        disabled={isLoading}
                        variant="outline"
                        className="w-full border-[#C4BAD9] text-[#C4BAD9] hover:bg-[#C4BAD9] hover:text-[#2d2d2d] font-medium py-3 rounded-lg text-[14px] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                      >
                        {isLoading ? (
                          <div className="flex items-center justify-center">
                            <div className="w-4 h-4 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mr-2"></div>
                            Resending...
                          </div>
                        ) : (
                          'Resend Email'
                        )}
                      </Button>
                      
                      <Button
                        onClick={() => navigate('/auth/login')}
                        className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] font-semibold py-3 rounded-lg text-[16px] transition-all duration-200"
                      >
                        Back to Login
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="text-center mt-6">
            <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
              Need help? Contact our{' '}
              <a href="#" className="text-[#C4BAD9] hover:underline">support team</a>
            </p>
          </div>
        </div>
      </div>
    </BackgroundGradientAnimation>
  );
};