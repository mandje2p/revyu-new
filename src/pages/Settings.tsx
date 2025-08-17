import React, { useState } from "react";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { useLanguage } from "../contexts/LanguageContext";
import { UserIcon, ShieldIcon, CreditCardIcon, EyeIcon, EyeOffIcon } from "lucide-react";

export const Settings = (): JSX.Element => {
  const { t } = useLanguage();
  const [settings, setSettings] = useState({
    profile: {
      name: "Lingkan",
      email: "lingkan@example.com",
    },
    billing: {
      plan: "Professional",
      nextBilling: "2025-01-15",
      amount: "€49.99",
    },
  });

  // Password change state management
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [passwordErrors, setPasswordErrors] = useState({
    current: "",
    new: "",
    confirm: "",
    general: "",
  });

  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Password validation function
  const validatePassword = (password: string) => {
    if (password.length < 8) {
      return "Password must be at least 8 characters long";
    }
    if (!/(?=.*[a-z])/.test(password)) {
      return "Password must contain at least one lowercase letter";
    }
    if (!/(?=.*[A-Z])/.test(password)) {
      return "Password must contain at least one uppercase letter";
    }
    if (!/(?=.*\d)/.test(password)) {
      return "Password must contain at least one number";
    }
    return "";
  };

  // Handle password change
  const handlePasswordChange = () => {
    // Reset previous errors and success messages
    setPasswordErrors({
      current: "",
      new: "",
      confirm: "",
      general: "",
    });
    setPasswordSuccess("");

    // Validate current password
    if (!passwordData.currentPassword) {
      setPasswordErrors(prev => ({
        ...prev,
        current: "Current password is required"
      }));
      return;
    }

    // Validate new password
    const newPasswordError = validatePassword(passwordData.newPassword);
    if (newPasswordError) {
      setPasswordErrors(prev => ({
        ...prev,
        new: newPasswordError
      }));
      return;
    }

    // Validate password confirmation
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordErrors(prev => ({
        ...prev,
        confirm: "Passwords do not match"
      }));
      return;
    }

    // Simulate password change (in real app, this would be an API call)
    setTimeout(() => {
      setPasswordSuccess("Password changed successfully!");
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }, 1000);
  };

  // Toggle password visibility
  const togglePasswordVisibility = (field: 'current' | 'new' | 'confirm') => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  return (
    <div className="w-full h-full flex gap-6">
      {/* Main Content */}
      <div className="flex-1 bg-[linear-gradient(180deg,#ECE8F3_0%,#C4BAD9_100%)] rounded-[25px] shadow-xl p-6">
          {/* Header with Save Changes Button in Top-Right */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-[#595959] text-[22px] font-montserrat font-medium tracking-[0] leading-[normal] mb-2 transition-all duration-200">
                {t('settings.title')}
              </h1>
              <p className="text-[#aeafae] text-[13.5px] [font-family:'Inter',Helvetica] font-normal tracking-[0] leading-[normal]">
                {t('settings.subtitle')}
              </p>
            </div>
            {/* Save Changes Button - Top Right Position */}
            <Button className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-8 py-3 rounded-[12px] shadow-sm transition-all duration-200">
              Save Changes
            </Button>
          </div>

          {/* Main Content Grid - Two Columns */}
          <div className="grid grid-cols-2 gap-6 h-[calc(100vh-200px)] overflow-y-auto">
              {/* Left Column */}
              <div className="space-y-6">
                {/* Profile Information Section */}
                <Card className="bg-white rounded-[15px] border border-[#e0e0e0] h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
                      <UserIcon className="w-4 h-4 mr-2" />
                      Profile Information
                    </h3>
                    
                    <div className="space-y-3">
                      <div>
                        <label className="text-[#6b7280] text-[11px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                          Full Name
                        </label>
                        <input 
                          type="text" 
                          value={settings.profile.name}
                          className="w-full p-2 border border-[#e0e0e0] rounded-lg text-[#595959] text-[12px] focus:ring-2 focus:ring-[#ffac00] focus:border-transparent"
                          onChange={(e) => setSettings({
                            ...settings, 
                            profile: {...settings.profile, name: e.target.value}
                          })}
                        />
                      </div>
                      
                      <div>
                        <label className="text-[#6b7280] text-[11px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                          Email Address
                        </label>
                        <input 
                          type="email" 
                          value={settings.profile.email}
                          className="w-full p-2 border border-[#e0e0e0] rounded-lg text-[#595959] text-[12px] focus:ring-2 focus:ring-[#ffac00] focus:border-transparent"
                          onChange={(e) => setSettings({
                            ...settings, 
                            profile: {...settings.profile, email: e.target.value}
                          })}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Password Settings Section */}
                <Card className="bg-white rounded-[15px] border border-[#e0e0e0]">
                  <CardContent className="p-4">
                    <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
                      <ShieldIcon className="w-4 h-4 mr-2" />
                      Password Settings
                    </h3>
                    
                    <div className="space-y-3">
                      {/* Current Password */}
                      <div>
                        <label className="text-[#6b7280] text-[11px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                          Current Password
                        </label>
                        <div className="relative">
                          <input 
                            type={showPasswords.current ? "text" : "password"}
                            value={passwordData.currentPassword}
                            className={`w-full p-2 pr-8 border rounded-lg text-[#595959] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                              passwordErrors.current ? 'border-red-500' : 'border-[#e0e0e0]'
                            }`}
                            onChange={(e) => setPasswordData({
                              ...passwordData,
                              currentPassword: e.target.value
                            })}
                            placeholder="Enter current password"
                          />
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility('current')}
                            className="absolute right-2 top-1/2 transform -translate-y-1/2 text-[#6b7280] hover:text-[#595959]"
                          >
                            {showPasswords.current ? <EyeOffIcon className="w-3 h-3" /> : <EyeIcon className="w-3 h-3" />}
                          </button>
                        </div>
                        {passwordErrors.current && (
                          <p className="text-red-600 text-[10px] mt-1">{passwordErrors.current}</p>
                        )}
                      </div>

                      {/* New Password */}
                      <div>
                        <label className="text-[#6b7280] text-[11px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                          New Password
                        </label>
                        <div className="relative">
                          <input 
                            type={showPasswords.new ? "text" : "password"}
                            value={passwordData.newPassword}
                            className={`w-full p-2 pr-8 border rounded-lg text-[#595959] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                              passwordErrors.new ? 'border-red-500' : 'border-[#e0e0e0]'
                            }`}
                            onChange={(e) => setPasswordData({
                              ...passwordData,
                              newPassword: e.target.value
                            })}
                            placeholder="Enter new password"
                          />
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility('new')}
                            className="absolute right-2 top-1/2 transform -translate-y-1/2 text-[#6b7280] hover:text-[#595959]"
                          >
                            {showPasswords.new ? <EyeOffIcon className="w-3 h-3" /> : <EyeIcon className="w-3 h-3" />}
                          </button>
                        </div>
                        {passwordErrors.new && (
                          <p className="text-red-600 text-[10px] mt-1">{passwordErrors.new}</p>
                        )}
                      </div>

                      {/* Confirm Password */}
                      <div>
                        <label className="text-[#6b7280] text-[11px] [font-family:'Inter',Helvetica] font-normal block mb-1">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <input 
                            type={showPasswords.confirm ? "text" : "password"}
                            value={passwordData.confirmPassword}
                            className={`w-full p-2 pr-8 border rounded-lg text-[#595959] text-[12px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                              passwordErrors.confirm ? 'border-red-500' : 'border-[#e0e0e0]'
                            }`}
                            onChange={(e) => setPasswordData({
                              ...passwordData,
                              confirmPassword: e.target.value
                            })}
                            placeholder="Confirm new password"
                          />
                          <button
                            type="button"
                            onClick={() => togglePasswordVisibility('confirm')}
                            className="absolute right-2 top-1/2 transform -translate-y-1/2 text-[#6b7280] hover:text-[#595959]"
                          >
                            {showPasswords.confirm ? <EyeOffIcon className="w-3 h-3" /> : <EyeIcon className="w-3 h-3" />}
                          </button>
                        </div>
                        {passwordErrors.confirm && (
                          <p className="text-red-600 text-[10px] mt-1">{passwordErrors.confirm}</p>
                        )}
                      </div>

                      {/* Password Requirements */}
                      <div className="text-[#6b7280] text-[10px] space-y-1">
                        <p>Password requirements:</p>
                        <ul className="list-disc list-inside space-y-1 ml-2">
                          <li>At least 8 characters long</li>
                          <li>Contains uppercase and lowercase letters</li>
                          <li>Contains at least one number</li>
                        </ul>
                      </div>

                      {/* Success/Error Messages */}
                      {passwordSuccess && (
                        <div className="p-2 bg-green-50 border border-green-200 rounded-lg">
                          <p className="text-green-700 text-[10px]">{passwordSuccess}</p>
                        </div>
                      )}

                      {passwordErrors.general && (
                        <div className="p-2 bg-red-50 border border-red-200 rounded-lg">
                          <p className="text-red-700 text-[10px]">{passwordErrors.general}</p>
                        </div>
                      )}

                      {/* Change Password Button */}
                      <Button 
                        onClick={handlePasswordChange}
                        className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-4 py-2 rounded-[12px] shadow-sm text-[12px]"
                      >
                        Change Password
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                {/* Profile Picture Section */}
                <Card className="bg-white rounded-[15px] border border-[#e0e0e0] h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
                      <UserIcon className="w-4 h-4 mr-2" />
                      Profile Picture
                    </h3>
                    
                    <div className="flex flex-col items-center space-y-4">
                      <div className="w-20 h-20 bg-[#C4BAD9] rounded-full flex items-center justify-center">
                        <UserIcon className="w-10 h-10 text-[#2d2d2d]" />
                      </div>
                      
                      <div className="text-center">
                        <div className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-medium mb-2">
                          Lingkan
                        </div>
                        <div className="text-[#6b7280] text-[11px] [font-family:'Inter',Helvetica] font-normal mb-3">
                          Administrator
                        </div>
                      </div>
                      
                      <div className="flex space-x-2 w-full">
                        <Button className="flex-1 bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium py-2 rounded text-[11px]">
                          Upload Photo
                        </Button>
                        <Button className="flex-1 bg-gray-100 hover:bg-gray-200 text-[#595959] font-medium py-2 rounded text-[11px]">
                          Remove
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                {/* Billing Information Section */}
                <Card className="bg-white rounded-[15px] border border-[#e0e0e0] h-fit">
                  <CardContent className="p-4">
                    <h3 className="text-[#595959] text-[14px] [font-family:'Inter',Helvetica] font-semibold mb-4 flex items-center">
                      <CreditCardIcon className="w-4 h-4 mr-2" />
                      Billing Information
                    </h3>
                    
                    <div className="space-y-3">
                      <div className="flex items-center justify-between py-2 border-b border-[#f0f0f0]">
                        <span className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          Current Plan
                        </span>
                        <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-medium">
                          {settings.billing.plan}
                        </span>
                      </div>
                      
                      <div className="flex items-center justify-between py-2 border-b border-[#f0f0f0]">
                        <span className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          Next Billing Date
                        </span>
                        <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-medium">
                          {settings.billing.nextBilling}
                        </span>
                      </div>
                      
                      <div className="flex items-center justify-between py-2 border-b border-[#f0f0f0]">
                        <span className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          Amount
                        </span>
                        <span className="text-[#595959] text-[12px] [font-family:'Inter',Helvetica] font-medium">
                          {settings.billing.amount}
                        </span>
                      </div>
                      
                      <div className="flex space-x-2 mt-4">
                        <Button className="flex-1 bg-[#ffac00] hover:bg-[#e69900] text-black font-medium py-2 rounded text-[12px]">
                          Upgrade Plan
                        </Button>
                        <Button className="flex-1 bg-gray-100 hover:bg-gray-200 text-[#595959] font-medium py-2 rounded text-[12px]">
                          View Invoices
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
          </div>
      </div>
    </div>
  );
};