import React, { useState, useRef } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, ChevronLeft, ChevronRight, Upload, Download, Mail, CreditCard, Check, Palette, Truck, Settings, Plus } from "lucide-react";
import { ChevronDown } from "lucide-react";

interface FlyerDesignerProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
  isAutoOpened?: boolean;
}

interface FlyerSettings {
  template: string;
  colorVariant: number;
  size: string;
  quantity: number;
  logoOption: 'default' | 'custom';
  customLogo: File | null;
  customLogoPreview: string;
  easelQuantity: number;
  mainTitle: string;
  subtitle: string;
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
  const [showPrizesSection, setShowPrizesSection] = useState(false);
  const [flyerPrizes, setFlyerPrizes] = useState([
    '10% de réduction',
    'Café gratuit', 
    '5% de réduction',
    'Essayez encore',
    '20% de réduction',
    'Dessert gratuit',
    'Boisson gratuite',
    'Menu gratuit'
  ]);
  const [flyerSettings, setFlyerSettings] = useState<FlyerSettings>({
    template: 'professional',
    colorVariant: 0,
    size: 'M',
    quantity: 100,
    logoOption: 'default',
    customLogo: null,
    customLogoPreview: '',
    easelQuantity: 0,
    mainTitle: 'Spin & Win!',
    subtitle: 'Amazing prizes await you'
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
    { id: 'professional', name: 'Design Professionnel' },
    { id: 'modern', name: 'Design Moderne' },
    { id: 'elegant', name: 'Design Élégant' },
    { id: 'creative', name: 'Design Créatif' }
  ];

  const colorVariants = [
    { id: 0, name: 'Rouge', color: '#DC2626', image: '/Revyu-sample.jpg' },
    { id: 1, name: 'Violet', color: '#9B59B6', image: '/Revyu-sample.jpg' },
    { id: 2, name: 'Bleu', color: '#3498DB', image: '/Revyu-flyer-1-2.jpg' },
    { id: 3, name: 'Vert', color: '#27AE60', image: '/Revyu-flyer-1-3.jpg' },
    { id: 4, name: 'Orange', color: '#E67E22', image: '/Revyu-flyer-1-4.jpg' },
    { id: 5, name: 'Gris', color: '#95A5A6', image: '/Revyu-flyer-1-5.jpg' }
  ];

  const sizeOptions = [
    { value: 'M', label: 'Medium (10x15cm) - €0.5/unité' },
    { value: 'L', label: 'Large (15x21cm) - €0.8/unité' }
  ];

  const quantityOptions = [
    { value: 50, label: '50 unités' },
    { value: 100, label: '100 unités' },
    { value: 250, label: '250 unités' },
    { value: 500, label: '500 unités' },
    { value: 1000, label: '1000 unités' }
  ];

  const easelOptions = [
    { value: 0, label: '0 unité' },
    { value: 1, label: '1 unité' },
    { value: 2, label: '2 unités' },
    { value: 5, label: '5 unités' }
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
    
    if (currentStep === 3) {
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
    const sizePrice = flyerSettings.size === 'M' ? 0.5 : 0.8;
    const quantityPrice = sizePrice * flyerSettings.quantity;
    const easelPrice = flyerSettings.easelQuantity * 15; // €15 per easel
    return (quantityPrice + easelPrice).toFixed(2);
  };

  const renderFlyerPreview = () => {
    const selectedColorVariant = colorVariants.find(c => c.id === flyerSettings.colorVariant);
    
    const flyerImage = selectedColorVariant?.image || '/Revyu-flyer-1-6.jpg';
    
    return (
      <div className="relative w-full h-full bg-white rounded-lg shadow-lg overflow-hidden border-2 border-gray-200 flex flex-col">
        <img 
          src={flyerImage} 
          alt={`Flyer Preview - ${selectedColorVariant?.name}`}
          className="w-full h-full object-cover"
        />
        
        {/* Title overlay in yellow banner */}
        <div className="absolute left-0 right-0 text-center px-4" style={{ top: '20%' }}>
        </div>
      </div>
    );
  };
}