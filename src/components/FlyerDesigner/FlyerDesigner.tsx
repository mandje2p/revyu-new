import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, ChevronLeft, ChevronRight, Upload, Download, Mail, CreditCard, Check, Image, Palette, Settings, Truck, FileText } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isAutoOpened?: boolean;
}

interface FlyerSettings {
  template: string;
  size: string;
  quantity: number;
  logoOption: 'default' | 'custom';
  customLogo: File | null;
  customLogoPreview: string;
  easelSize: string;
  buttonColor: string;
}

interface DeliveryInfo {
  firstName: string;
  lastName: string;
  company: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
  email: string;
}

interface PaymentInfo {
  cardNumber: string;
  expiryDate: string;
  cvv: string;
  cardholderName: string;
}

export const FlyerDesigner: React.FC<FlyerDesignerProps> = ({ 
  isOpen, 
  onClose, 
  gameData,
  isAutoOpened = false
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [flyerSettings, setFlyerSettings] = useState<FlyerSettings>({
    template: 'template1',
    size: 'A4',
    quantity: 100,
    logoOption: 'default',
    customLogo: null,
    customLogoPreview: '',
    easelSize: 'medium',
    buttonColor: '#C4BAD9'
  });

  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryInfo>({
    firstName: '',
    lastName: '',
    company: '',
    address: '',
    city: '',
    postalCode: '',
    country: 'France',
    phone: '',
    email: ''
  });

  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo>({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardholderName: ''
  });

  const [errors, setErrors] = useState<{[key: string]: string}>({});
  const [orderComplete, setOrderComplete] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const templates = [
    { id: 'template1', name: 'Classic Red', image: '/Revyu-flyer-1-1.jpg' },
    { id: 'template2', name: 'Modern Blue', image: '/Revyu-flyer-2-1.jpg' },
    { id: 'template3', name: 'Elegant Purple', image: '/Revyu-flyer-3-1.jpg' }
  ];

  const sizeOptions = [
    { value: 'A4', label: 'A4 (21x29.7cm)', price: '€29.99' },
    { value: 'A5', label: 'A5 (14.8x21cm)', price: '€24.99' },
    { value: 'A3', label: 'A3 (29.7x42cm)', price: '€39.99' }
  ];

  const quantityOptions = [
    { value: 100, label: '100 flyers', price: '€29.99' },
    { value: 250, label: '250 flyers', price: '€45.00' },
    { value: 500, label: '500 flyers', price: '€65.00' }
  ];

  const easelOptions = [
    { value: 'small', label: 'Small (30cm)', price: '€15.00' },
    { value: 'medium', label: 'Medium (50cm)', price: '€25.00' },
    { value: 'large', label: 'Large (70cm)', price: '€35.00' }
  ];

  const steps = [
    { number: 1, title: 'Design', icon: Palette },
    { number: 2, title: 'Delivery', icon: Truck },
    { number: 3, title: 'Payment', icon: CreditCard }
  ];

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      setFlyerSettings(prev => ({
        ...prev,
        customLogo: file,
        customLogoPreview: e.target?.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const validateStep2 = (): boolean => {
    // No validation required - all fields are optional
    return true;
  };

  const validateStep3 = (): boolean => {
    const newErrors: {[key: string]: string} = {};
    
    if (!paymentInfo.cardNumber.trim()) {
      newErrors.cardNumber = 'Card number is required';
    }
    
    if (!paymentInfo.expiryDate.trim()) {
      newErrors.expiryDate = 'Expiry date is required';
    }
    
    if (!paymentInfo.cvv.trim()) {
      newErrors.cvv = 'CVV is required';
    }
    
    if (!paymentInfo.cardholderName.trim()) {
      newErrors.cardholderName = 'Cardholder name is required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    let isValid = true;
    
    if (currentStep === 2) {
      isValid = validateStep2();
    } else if (currentStep === 3) {
      isValid = validateStep3();
      if (isValid) {
        setOrderComplete(true);
        return;
      }
    }
    
    if (isValid && currentStep < 3) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const calculateTotal = () => {
    const sizePrice = parseFloat(sizeOptions.find(s => s.value === flyerSettings.size)?.price.replace('€', '') || '0');
    const quantityPrice = parseFloat(quantityOptions.find(q => q.value === flyerSettings.quantity)?.price.replace('€', '') || '0');
    const easelPrice = parseFloat(easelOptions.find(e => e.value === flyerSettings.easelSize)?.price.replace('€', '') || '0');
    return (sizePrice + quantityPrice + easelPrice).toFixed(2);
  };

  const renderFlyerPreview = () => {
    const selectedTemplate = templates.find(t => t.id === flyerSettings.template);
    
    return (
      <div className="relative w-full h-full bg-white rounded-lg shadow-lg overflow-hidden">
        <img 
          src={selectedTemplate?.image} 
          alt="Flyer Preview"
          className="w-full h-full object-cover"
        />
        
        {/* Logo Overlay */}
        {flyerSettings.logoOption === 'default' && (
          <div className="absolute top-4 left-4">
            <img 
              src="/revyulogo.png" 
              alt="Default Logo" 
              className="h-8 w-auto"
            />
          </div>
        )}
        
        {flyerSettings.logoOption === 'custom' && flyerSettings.customLogoPreview && (
          <div className="absolute top-4 left-4">
            <img 
              src={flyerSettings.customLogoPreview} 
              alt="Custom Logo" 
              className="h-8 w-auto"
            />
          </div>
        )}
        
        {/* Button with live color */}
        <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2">
          <button 
            className="px-6 py-3 text-white font-bold rounded-full shadow-lg text-sm"
            style={{ backgroundColor: flyerSettings.buttonColor }}
          >
            SCAN TO PLAY
          </button>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[20px] w-full max-w-6xl h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[24px] font-bold">
              Flyer Designer
            </h2>
            <p className="text-[#6b7280] text-[14px] mt-1">
              Create professional flyers for "{gameData?.name}"
            </p>
          </div>
          <Button variant="ghost" onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Progress Bar */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-200 ${
                  currentStep >= step.number 
                    ? 'bg-[#C4BAD9] border-[#C4BAD9] text-white' 
                    : 'border-gray-300 text-gray-400'
                }`}>
                  {currentStep > step.number ? (
                    <Check className="w-5 h-5" />
                  ) : (
                    <step.icon className="w-5 h-5" />
                  )}
                </div>
                <span className={`ml-3 text-sm font-medium ${
                  currentStep >= step.number ? 'text-[#2d2d2d]' : 'text-gray-400'
                }`}>
                  {step.title}
                </span>
                {index < steps.length - 1 && (
                  <div className={`w-16 h-0.5 mx-4 ${
                    currentStep > step.number ? 'bg-[#C4BAD9]' : 'bg-gray-300'
                  }`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {/* Step 1: Design */}
          {currentStep === 1 && (
            <div className="h-full p-6">
              <div className="grid grid-cols-2 gap-8 h-full">
                {/* Settings Panel */}
                <div className="space-y-6 overflow-y-auto">
                  <div>
                    <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-4">Design Your Flyer</h3>
                    
                    {/* Template Selection */}
                    <div className="mb-6">
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Choose Template
                      </label>
                      <div className="grid grid-cols-3 gap-3">
                        {templates.map((template) => (
                          <button
                            key={template.id}
                            onClick={() => setFlyerSettings(prev => ({ ...prev, template: template.id }))}
                            className={`relative rounded-lg overflow-hidden border-2 transition-all duration-200 ${
                              flyerSettings.template === template.id
                                ? 'border-[#C4BAD9] ring-2 ring-[#C4BAD9] ring-opacity-50'
                                : 'border-gray-300 hover:border-gray-400'
                            }`}
                          >
                            <img 
                              src={template.image} 
                              alt={template.name}
                              className="w-full h-24 object-cover"
                            />
                            <div className="p-2 bg-white">
                              <span className="text-[12px] font-medium">{template.name}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Size and Quantity Row */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      {/* Flyer Size */}
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Flyer Size
                        </label>
                        <div className="space-y-2">
                          {sizeOptions.map((option) => (
                            <button
                              key={option.value}
                              onClick={() => setFlyerSettings(prev => ({ ...prev, size: option.value }))}
                              className={`w-full p-3 rounded-lg border-2 text-left transition-all duration-200 ${
                                flyerSettings.size === option.value
                                  ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                                  : 'border-gray-300 hover:border-gray-400'
                              }`}
                            >
                              <div className="font-medium text-[14px]">{option.label}</div>
                              <div className="text-[12px] text-gray-600">{option.price}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Quantity Dropdown */}
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Quantity
                        </label>
                        <select
                          value={flyerSettings.quantity}
                          onChange={(e) => setFlyerSettings(prev => ({ ...prev, quantity: parseInt(e.target.value) }))}
                          className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                        >
                          {quantityOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label} - {option.price}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Logo and Easel Row */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      {/* Logo Field */}
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Logo
                        </label>
                        <div className="space-y-3">
                          {/* Logo Options */}
                          <div className="space-y-2">
                            <label className="flex items-center space-x-2 cursor-pointer">
                              <input
                                type="radio"
                                name="logoOption"
                                checked={flyerSettings.logoOption === 'default'}
                                onChange={() => setFlyerSettings(prev => ({ ...prev, logoOption: 'default' }))}
                                className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                              />
                              <span className="text-[#2d2d2d] text-[14px]">Default Logo</span>
                            </label>
                            
                            <label className="flex items-center space-x-2 cursor-pointer">
                              <input
                                type="radio"
                                name="logoOption"
                                checked={flyerSettings.logoOption === 'custom'}
                                onChange={() => setFlyerSettings(prev => ({ ...prev, logoOption: 'custom' }))}
                                className="w-4 h-4 text-[#C4BAD9] border-gray-300 focus:ring-[#C4BAD9]"
                              />
                              <span className="text-[#2d2d2d] text-[14px]">Custom Logo</span>
                            </label>
                          </div>

                          {/* Custom Logo Upload */}
                          {flyerSettings.logoOption === 'custom' && (
                            <div className="mt-3">
                              {flyerSettings.customLogoPreview ? (
                                <div className="space-y-2">
                                  <div className="w-full h-16 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center">
                                    <img 
                                      src={flyerSettings.customLogoPreview} 
                                      alt="Logo Preview" 
                                      className="max-h-12 max-w-full object-contain"
                                    />
                                  </div>
                                  <Button
                                    onClick={() => logoInputRef.current?.click()}
                                    variant="outline"
                                    className="w-full text-[12px] py-2"
                                  >
                                    Change Logo
                                  </Button>
                                </div>
                              ) : (
                                <div
                                  className="w-full h-16 bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#C4BAD9] transition-colors"
                                  onClick={() => logoInputRef.current?.click()}
                                >
                                  <Upload className="w-4 h-4 text-gray-400 mb-1" />
                                  <span className="text-[10px] text-gray-600">Upload Logo</span>
                                </div>
                              )}
                              
                              <input
                                ref={logoInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/jpg,image/svg+xml"
                                onChange={handleLogoUpload}
                                className="hidden"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Easel Size */}
                      <div>
                        <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                          Easel Size
                        </label>
                        <div className="space-y-2">
                          {easelOptions.map((option) => (
                            <button
                              key={option.value}
                              onClick={() => setFlyerSettings(prev => ({ ...prev, easelSize: option.value }))}
                              className={`w-full p-3 rounded-lg border-2 text-left transition-all duration-200 ${
                                flyerSettings.easelSize === option.value
                                  ? 'border-[#C4BAD9] bg-[#C4BAD9] bg-opacity-10'
                                  : 'border-gray-300 hover:border-gray-400'
                              }`}
                            >
                              <div className="font-medium text-[14px]">{option.label}</div>
                              <div className="text-[12px] text-gray-600">{option.price}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Button Color */}
                    <div>
                      <label className="text-[#2d2d2d] text-[16px] font-semibold block mb-3">
                        Button Color
                      </label>
                      <div className="flex items-center space-x-3">
                        <input
                          type="color"
                          value={flyerSettings.buttonColor}
                          onChange={(e) => setFlyerSettings(prev => ({ ...prev, buttonColor: e.target.value }))}
                          className="w-12 h-12 rounded-lg border-2 border-gray-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={flyerSettings.buttonColor}
                          onChange={(e) => setFlyerSettings(prev => ({ ...prev, buttonColor: e.target.value }))}
                          className="flex-1 p-3 border border-gray-300 rounded-lg text-[14px] font-mono"
                          placeholder="#C4BAD9"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Preview Panel */}
                <div className="flex flex-col">
                  <h4 className="text-[#2d2d2d] text-[18px] font-semibold mb-4">Preview</h4>
                  <div className="flex-1 bg-gray-100 rounded-lg border-2 border-gray-200 p-4">
                    {renderFlyerPreview()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Delivery */}
          {currentStep === 2 && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Delivery Information</h3>
                
                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      First Name
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.firstName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, firstName: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Your first name"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.lastName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, lastName: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Your last name"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Company
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.company}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, company: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Company name (optional)"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Address
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.address}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, address: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Street address"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      City
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.city}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, city: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="City"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Postal Code
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo.postalCode}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, postalCode: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="Postal code"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Phone
                    </label>
                    <input
                      type="tel"
                      value={deliveryInfo.phone}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="+33 6 12 34 56 78"
                    />
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Email
                    </label>
                    <input
                      type="email"
                      value={deliveryInfo.email}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, email: e.target.value }))}
                      className="w-full p-3 border border-gray-300 rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent"
                      placeholder="your.email@example.com"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Payment */}
          {currentStep === 3 && !orderComplete && (
            <div className="h-full p-6">
              <div className="max-w-2xl mx-auto">
                <h3 className="text-[#2d2d2d] text-[20px] font-bold mb-6">Payment Information</h3>
                
                {/* Order Summary */}
                <Card className="bg-gray-50 rounded-lg border border-gray-200 mb-6">
                  <CardContent className="p-4">
                    <h4 className="text-[#2d2d2d] text-[16px] font-semibold mb-3">Order Summary</h4>
                    <div className="space-y-2 text-[14px]">
                      <div className="flex justify-between">
                        <span>Template: {templates.find(t => t.id === flyerSettings.template)?.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Size: {flyerSettings.size}</span>
                        <span>{sizeOptions.find(s => s.value === flyerSettings.size)?.price}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Quantity: {flyerSettings.quantity}</span>
                        <span>{quantityOptions.find(q => q.value === flyerSettings.quantity)?.price}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Easel: {flyerSettings.easelSize}</span>
                        <span>{easelOptions.find(e => e.value === flyerSettings.easelSize)?.price}</span>
                      </div>
                      <div className="border-t border-gray-300 pt-2 flex justify-between font-semibold">
                        <span>Total:</span>
                        <span>€{calculateTotal()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Payment Form */}
                <div className="space-y-4">
                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Card Number *
                    </label>
                    <input
                      type="text"
                      value={paymentInfo.cardNumber}
                      onChange={(e) => setPaymentInfo(prev => ({ ...prev, cardNumber: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.cardNumber ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="1234 5678 9012 3456"
                    />
                    {errors.cardNumber && (
                      <p className="text-red-600 text-[12px] mt-1">{errors.cardNumber}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        Expiry Date *
                      </label>
                      <input
                        type="text"
                        value={paymentInfo.expiryDate}
                        onChange={(e) => setPaymentInfo(prev => ({ ...prev, expiryDate: e.target.value }))}
                        className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                          errors.expiryDate ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="MM/YY"
                      />
                      {errors.expiryDate && (
                        <p className="text-red-600 text-[12px] mt-1">{errors.expiryDate}</p>
                      )}
                    </div>

                    <div>
                      <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                        CVV *
                      </label>
                      <input
                        type="text"
                        value={paymentInfo.cvv}
                        onChange={(e) => setPaymentInfo(prev => ({ ...prev, cvv: e.target.value }))}
                        className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                          errors.cvv ? 'border-red-500' : 'border-gray-300'
                        }`}
                        placeholder="123"
                      />
                      {errors.cvv && (
                        <p className="text-red-600 text-[12px] mt-1">{errors.cvv}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-[#2d2d2d] text-[14px] font-medium block mb-2">
                      Cardholder Name *
                    </label>
                    <input
                      type="text"
                      value={paymentInfo.cardholderName}
                      onChange={(e) => setPaymentInfo(prev => ({ ...prev, cardholderName: e.target.value }))}
                      className={`w-full p-3 border rounded-lg text-[14px] focus:ring-2 focus:ring-[#C4BAD9] focus:border-transparent ${
                        errors.cardholderName ? 'border-red-500' : 'border-gray-300'
                      }`}
                      placeholder="John Doe"
                    />
                    {errors.cardholderName && (
                      <p className="text-red-600 text-[12px] mt-1">{errors.cardholderName}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Order Complete */}
          {orderComplete && (
            <div className="h-full p-6 flex items-center justify-center">
              <div className="text-center max-w-md">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Check className="w-8 h-8 text-green-600" />
                </div>
                
                <h3 className="text-[#2d2d2d] text-[24px] font-bold mb-4">
                  Order Confirmed!
                </h3>
                
                <p className="text-[#6b7280] text-[16px] mb-6">
                  Your flyers will be printed and delivered within 3-5 business days.
                </p>
                
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                  <p className="text-green-800 text-[14px] font-medium">
                    Order #FL-{Date.now().toString().slice(-6)}
                  </p>
                  <p className="text-green-700 text-[12px] mt-1">
                    Confirmation email sent to {deliveryInfo.email || 'your email'}
                  </p>
                </div>
                
                <Button
                  onClick={onClose}
                  className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8 py-3 rounded-lg font-semibold"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {!orderComplete && (
          <div className="flex items-center justify-between p-6 border-t border-gray-200">
            <div className="text-[#6b7280] text-[14px]">
              Step {currentStep} of 3
            </div>
            
            <div className="flex items-center space-x-3">
              {currentStep > 1 && (
                <Button
                  onClick={handlePrevious}
                  variant="outline"
                  className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
                >
                  <ChevronLeft className="w-4 h-4 mr-2" />
                  Précédent
                </Button>
              )}
              <Button
                onClick={onClose}
                variant="outline"
                className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
              >
                Cancel
              </Button>
              <Button
                onClick={handleNext}
                className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] px-8"
              >
                {currentStep === 3 ? 'Complete Order' : 'Suivant'}
                {currentStep < 3 && <ChevronRight className="w-4 h-4 ml-2" />}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};