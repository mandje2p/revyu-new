import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";

export const AuthLanding = (): JSX.Element => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <img
            className="w-[180px] h-auto object-contain mx-auto"
            alt="Revyu Logo"
            src="/revyulogo.png"
          />
          <p className="text-[#6b7280] text-[16px] [font-family:'Inter',Helvetica] font-normal mt-4">
            Welcome to Revyu
          </p>
          <p className="text-[#aeafae] text-[14px] [font-family:'Inter',Helvetica] font-normal">
            Gamify your customer reviews and boost your business
          </p>
        </div>

        {/* Authentication Options Card */}
        <Card className="bg-white rounded-[20px] shadow-2xl border-0">
          <CardContent className="p-8">
            <div className="text-center mb-6">
              <h2 className="text-[#2d2d2d] text-[24px] font-montserrat font-medium mb-2">
                Get Started
              </h2>
              <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal">
                Choose an option to continue
              </p>
            </div>

            <div className="space-y-4">
              {/* Login Button */}
              <Button
                onClick={() => navigate('/auth/login')}
                className="w-full bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] font-semibold py-4 rounded-lg text-[16px] transition-all duration-200"
              >
                Sign In to Your Account
              </Button>

              {/* Sign Up Button */}
              <Button
                onClick={() => navigate('/auth/signup')}
                variant="outline"
                className="w-full border-2 border-[#C4BAD9] text-[#C4BAD9] hover:bg-[#C4BAD9] hover:text-[#2d2d2d] font-semibold py-4 rounded-lg text-[16px] transition-all duration-200"
              >
                Create New Account
              </Button>
            </div>

            {/* Additional Info */}
            <div className="text-center mt-6 pt-6 border-t border-gray-200">
              <p className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                By continuing, you agree to our{' '}
                <a href="#" className="text-[#C4BAD9] hover:underline">Terms of Service</a>
                {' '}and{' '}
                <a href="#" className="text-[#C4BAD9] hover:underline">Privacy Policy</a>
              </p>
            </div>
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
  );
};