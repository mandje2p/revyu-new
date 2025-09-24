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

  if (!isOpen) return null;

  if (orderComplete) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <Card className="w-full max-w-md mx-4">
          <CardContent className="p-6 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Commande confirmée !</h3>
            <p className="text-gray-600 mb-4">
              Votre commande de flyers a été traitée avec succès. Vous recevrez un email de confirmation sous peu.
            </p>
            <Button onClick={onClose} className="w-full">
              Fermer
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <Card className="w-full max-w-6xl mx-4 h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-2xl font-bold">Flyer Designer</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        
        <div className="flex-1 flex overflow-hidden">
          <div className="w-1/2 p-6 overflow-y-auto">
            <div className="mb-6">
              <div className="flex items-center space-x-4">
                {steps.map((step, index) => (
                  <div key={step.number} className="flex items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      currentStep >= step.number 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-gray-200 text-gray-600'
                    }`}>
                      {step.number}
                    </div>
                    <span className={`ml-2 text-sm ${
                      currentStep >= step.number ? 'text-blue-600 font-medium' : 'text-gray-500'
                    }`}>
                      {step.title}
                    </span>
                    {index < steps.length - 1 && (
                      <ChevronRight className="w-4 h-4 text-gray-400 ml-4" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {currentStep === 1 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Template</label>
                  <div className="grid grid-cols-2 gap-2">
                    {templates.map((template) => (
                      <Button
                        key={template.id}
                        variant={flyerSettings.template === template.id ? "default" : "outline"}
                        className="justify-start"
                        onClick={() => setFlyerSettings(prev => ({ ...prev, template: template.id }))}
                      >
                        {template.name}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Couleur</label>
                  <div className="grid grid-cols-3 gap-2">
                    {colorVariants.map((variant) => (
                      <Button
                        key={variant.id}
                        variant={flyerSettings.colorVariant === variant.id ? "default" : "outline"}
                        className="justify-start"
                        onClick={() => setFlyerSettings(prev => ({ ...prev, colorVariant: variant.id }))}
                      >
                        <div 
                          className="w-4 h-4 rounded-full mr-2" 
                          style={{ backgroundColor: variant.color }}
                        />
                        {variant.name}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Taille</label>
                  <div className="space-y-2">
                    {sizeOptions.map((size) => (
                      <Button
                        key={size.value}
                        variant={flyerSettings.size === size.value ? "default" : "outline"}
                        className="w-full justify-start"
                        onClick={() => setFlyerSettings(prev => ({ ...prev, size: size.value }))}
                      >
                        {size.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Quantité</label>
                  <div className="grid grid-cols-2 gap-2">
                    {quantityOptions.map((qty) => (
                      <Button
                        key={qty.value}
                        variant={flyerSettings.quantity === qty.value ? "default" : "outline"}
                        className="justify-start"
                        onClick={() => setFlyerSettings(prev => ({ ...prev, quantity: qty.value }))}
                      >
                        {qty.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Chevalets (optionnel)</label>
                  <div className="grid grid-cols-2 gap-2">
                    {easelOptions.map((easel) => (
                      <Button
                        key={easel.value}
                        variant={flyerSettings.easelQuantity === easel.value ? "default" : "outline"}
                        className="justify-start"
                        onClick={() => setFlyerSettings(prev => ({ ...prev, easelQuantity: easel.value }))}
                      >
                        {easel.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Informations de livraison</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Prénom</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      value={deliveryInfo.firstName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, firstName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Nom</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      value={deliveryInfo.lastName}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, lastName: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Entreprise</label>
                  <input
                    type="text"
                    className="w-full p-2 border rounded-md"
                    value={deliveryInfo.company}
                    onChange={(e) => setDeliveryInfo(prev => ({ ...prev, company: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Adresse</label>
                  <input
                    type="text"
                    className="w-full p-2 border rounded-md"
                    value={deliveryInfo.address}
                    onChange={(e) => setDeliveryInfo(prev => ({ ...prev, address: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Ville</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      value={deliveryInfo.city}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, city: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Code postal</label>
                    <input
                      type="text"
                      className="w-full p-2 border rounded-md"
                      value={deliveryInfo.postalCode}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, postalCode: e.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Pays</label>
                  <input
                    type="text"
                    className="w-full p-2 border rounded-md"
                    value={deliveryInfo.country}
                    onChange={(e) => setDeliveryInfo(prev => ({ ...prev, country: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Téléphone</label>
                    <input
                      type="tel"
                      className="w-full p-2 border rounded-md"
                      value={deliveryInfo.phone}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, phone: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Email</label>
                    <input
                      type="email"
                      className="w-full p-2 border rounded-md"
                      value={deliveryInfo.email}
                      onChange={(e) => setDeliveryInfo(prev => ({ ...prev, email: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Informations de paiement</h3>
                <div>
                  <label className="block text-sm font-medium mb-1">Numéro de carte</label>
                  <input
                    type="text"
                    className={`w-full p-2 border rounded-md ${errors.cardNumber ? 'border-red-500' : ''}`}
                    value={paymentInfo.cardNumber}
                    onChange={(e) => setPaymentInfo(prev => ({ ...prev, cardNumber: e.target.value }))}
                    placeholder="1234 5678 9012 3456"
                  />
                  {errors.cardNumber && <p className="text-red-500 text-sm mt-1">{errors.cardNumber}</p>}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Date d'expiration</label>
                    <input
                      type="text"
                      className={`w-full p-2 border rounded-md ${errors.expiryDate ? 'border-red-500' : ''}`}
                      value={paymentInfo.expiryDate}
                      onChange={(e) => setPaymentInfo(prev => ({ ...prev, expiryDate: e.target.value }))}
                      placeholder="MM/YY"
                    />
                    {errors.expiryDate && <p className="text-red-500 text-sm mt-1">{errors.expiryDate}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">CVV</label>
                    <input
                      type="text"
                      className={`w-full p-2 border rounded-md ${errors.cvv ? 'border-red-500' : ''}`}
                      value={paymentInfo.cvv}
                      onChange={(e) => setPaymentInfo(prev => ({ ...prev, cvv: e.target.value }))}
                      placeholder="123"
                    />
                    {errors.cvv && <p className="text-red-500 text-sm mt-1">{errors.cvv}</p>}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Nom du titulaire</label>
                  <input
                    type="text"
                    className={`w-full p-2 border rounded-md ${errors.cardholderName ? 'border-red-500' : ''}`}
                    value={paymentInfo.cardholderName}
                    onChange={(e) => setPaymentInfo(prev => ({ ...prev, cardholderName: e.target.value }))}
                    placeholder="John Doe"
                  />
                  {errors.cardholderName && <p className="text-red-500 text-sm mt-1">{errors.cardholderName}</p>}
                </div>
                
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-semibold mb-2">Récapitulatif de la commande</h4>
                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span>Flyers ({flyerSettings.quantity} unités)</span>
                      <span>€{((flyerSettings.size === 'M' ? 0.5 : 0.8) * flyerSettings.quantity).toFixed(2)}</span>
                    </div>
                    {flyerSettings.easelQuantity > 0 && (
                      <div className="flex justify-between">
                        <span>Chevalets ({flyerSettings.easelQuantity} unités)</span>
                        <span>€{(flyerSettings.easelQuantity * 15).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t pt-1 font-semibold flex justify-between">
                      <span>Total</span>
                      <span>€{calculateTotal()}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className="w-1/2 p-6 bg-gray-50">
            <div className="h-full flex flex-col">
              <h3 className="text-lg font-semibold mb-4">Aperçu</h3>
              <div className="flex-1 flex items-center justify-center">
                <div className="w-64 h-80">
                  {renderFlyerPreview()}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="p-6 border-t flex justify-between">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 1}
            className="bg-[#2a2a2a] hover:bg-[#1a1a1a] text-theme-primary border-[#2a2a2a] hover:border-[#1a1a1a]"
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            Précédent
          </Button>
          <Button onClick={handleNext}>
            {currentStep === 3 ? 'Confirmer la commande' : 'Suivant'}
            {currentStep < 3 && <ChevronRight className="w-4 h-4 ml-2" />}
          </Button>
        </div>
      </Card>
    </div>
  );
};