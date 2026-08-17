/**
 * Epicardz Seller Consignment Form
 * Design Philosophy: Mirrors buyer form design with seller-specific fields
 * - Side-by-side layout on desktop for better visual flow
 * - Epicardz branding with custom logo
 * - Grouped sections with subtle backgrounds
 * - Enhanced visual hierarchy
 */

import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LangToggle } from "@/components/LangToggle";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/LanguageContext";
import { useState, useRef } from "react"; // useRef kept for file input
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Upload, X } from "lucide-react";
import imageCompression from "browser-image-compression";

export default function SellerForm() {
  const { t } = useLanguage();
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [items, setItems] = useState([{ name: "", price: "" }]);
  const [payoutMethod, setPayoutMethod] = useState("");
  const [country, setCountry] = useState("United States");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addItem = () => {
    setItems([...items, { name: "", price: "" }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const updateItem = (index: number, field: "name" | "price", value: string) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  // File upload handlers
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setUploadedFiles([...uploadedFiles, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setUploadedFiles(uploadedFiles.filter((_, i) => i !== index));
  };

  const [lastSubmissionData, setLastSubmissionData] = useState<any>(null);
  const [, setLocation] = useLocation();

  const submitMutation = trpc.form.submitSeller.useMutation({
    onSuccess: (data) => {
      // Store pdfUrl in sessionStorage for the success page
      sessionStorage.setItem(
        "submissionData",
        JSON.stringify({
          pdfUrl: data.pdfUrl,
          submissionId: data.submissionId,
          formType: "seller",
        })
      );
      
      // Redirect to success page
      setLocation(`/success?id=${data.submissionId}&type=seller`);
    },
    onError: (error) => {
      toast.error(`Failed to submit form: ${error.message}`);
    },
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!agreedToTerms) {
      toast.error("Please agree to the terms and conditions");
      return;
    }

    if (uploadedFiles.length === 0) {
      toast.error("Please upload at least one photo of the item(s) being sold");
      return;
    }

    const formData = new FormData(e.currentTarget);

    // Compress and convert files to base64 for submission
    const compressionOptions = {
      maxSizeMB: 0.5,          // Max 500KB per image
      maxWidthOrHeight: 1200,  // Max 1200px dimension
      useWebWorker: true,
    };

    const filePromises = uploadedFiles.map(async (file) => {
      try {
        const compressed = await imageCompression(file, compressionOptions);
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(compressed);
        });
      } catch {
        // Fallback to original if compression fails
        return new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
      }
    });

    const fileDataArray = await Promise.all(filePromises);

    const submissionData = {
      firstName: formData.get("firstName") as string,
      lastName: formData.get("lastName") as string,
      country,
      address1: formData.get("address1") as string,
      address2: (formData.get("address2") as string) || undefined,
      city: formData.get("city") as string,
      state: formData.get("state") as string,
      postalCode: formData.get("postal") as string,
      phone: (formData.get("phone") as string) || undefined,
      email: formData.get("email") as string,
      instagram: (formData.get("instagram") as string) || undefined,
      payoutMethod,
      paymentAddress: formData.get("paymentAddress") as string,
      items,
      itemPhotos: fileDataArray,
      notes: (formData.get("notes") as string) || undefined,
      agreedToTerms,
    };

    // Store data for PDF generation after successful submission
    setLastSubmissionData(submissionData);
    
    submitMutation.mutate(submissionData);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header with Logo */}
      <header className="bg-card border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
          <div className="flex items-center justify-between gap-2">
            <img 
              src="/images/epicardz-logo.png" 
              alt="Epicardz" 
              className="h-9 sm:h-12 md:h-16 w-auto flex-shrink-0 max-w-[45%]"
            />
            <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4 min-w-0">
              <div className="text-right min-w-0">
                <h1 className="text-sm sm:text-xl md:text-2xl font-bold text-foreground leading-tight">
                  {t("seller.heading")}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-tight">{t("seller.subheading")}</p>
              </div>
              <LangToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
        {/* Instructions */}
        <div className="bg-card rounded-lg p-4 sm:p-6 shadow-sm border border-border mb-6 sm:mb-8">
          <h2 className="text-lg font-bold text-foreground mb-3">{t("seller.instructions.title")}</h2>
          <p className="text-sm text-foreground/80 leading-relaxed">
            {t("seller.instructions.body")}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="bg-card rounded-lg shadow-sm border border-border p-4 sm:p-6 md:p-8 space-y-8">
            
            {/* Personal Information Section */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("buyer.section.personal")}
              </h3>
              
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="firstName" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.firstName")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Input 
                    id="firstName" 
                    name="firstName"
                    required 
                    className="bg-background"
                    placeholder={t("buyer.ph.firstName")}
                  />
                </div>
                
                <div>
                  <Label htmlFor="lastName" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.lastName")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Input 
                    id="lastName" 
                    name="lastName"
                    required 
                    className="bg-background"
                    placeholder={t("buyer.ph.lastName")}
                  />
                </div>
              </div>

            </div>

            {/* Address Section */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("seller.section.address")}
              </h3>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="country" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.country")} <span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Input 
                    id="country" 
                    required 
                    className="bg-background"
                    placeholder={t("buyer.ph.country")}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                  />
                </div>
                
                <div>
                  <Label htmlFor="address1" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.address1")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Input 
                    id="address1" 
                    name="address1"
                    required 
                    className="bg-background"
                    placeholder={t("buyer.ph.address1")}
                  />
                </div>
                
                <div>
                  <Label htmlFor="address2" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.address2")}
                  </Label>
                  <Input 
                    id="address2" 
                    name="address2"
                    className="bg-background"
                    placeholder={t("buyer.ph.address2")}
                  />
                </div>
                
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="city" className="text-sm font-semibold text-foreground mb-2 block">
                      {t("buyer.city")}<span className="text-destructive ml-0.5">*</span>
                    </Label>
                    <Input 
                      id="city" 
                      name="city"
                      required 
                      className="bg-background"
                      placeholder={t("buyer.city")}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="state" className="text-sm font-semibold text-foreground mb-2 block">
                      {t("buyer.state")}<span className="text-destructive ml-0.5">*</span>
                    </Label>
                    <Input 
                      id="state" 
                      name="state"
                      required 
                      className="bg-background"
                      placeholder={t("buyer.state")}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="postal" className="text-sm font-semibold text-foreground mb-2 block">
                      {t("buyer.postal")}<span className="text-destructive ml-0.5">*</span>
                    </Label>
                    <Input 
                      id="postal" 
                      name="postal"
                      required 
                      className="bg-background"
                      placeholder={t("buyer.postal")}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Shipping Instructions */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("seller.section.shippingInstructions")}
              </h3>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
                <p className="text-sm text-blue-900 dark:text-blue-200 leading-relaxed">
                  {t("seller.shippingInstructions.body")}
                </p>
              </div>
            </div>

            {/* Contact Information */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("buyer.section.contact")}
              </h3>
              
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="phone" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.phone")}
                  </Label>
                  <Input 
                    id="phone" 
                    name="phone"
                    type="tel" 
                    className="bg-background"
                    placeholder="(555) 123-4567"
                  />
                </div>
                
                <div>
                  <Label htmlFor="email" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.email")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Input 
                    id="email" 
                    name="email"
                    type="email" 
                    required 
                    className="bg-background"
                    placeholder="email@example.com"
                  />
                </div>
              </div>

              <div className="mt-6">
                <Label htmlFor="instagram" className="text-sm font-semibold text-foreground mb-2 block">
                  {t("buyer.instagram")}
                </Label>
                <Input 
                  id="instagram" 
                  name="instagram"
                  className="bg-background"
                  placeholder={t("buyer.ph.instagram")}
                />
              </div>
            </div>

            {/* Payment Information */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("seller.section.payment")}
              </h3>
              
              <div className="bg-muted/30 rounded-lg p-5 space-y-5">
                <div>
                  <Label className="text-sm font-semibold text-foreground mb-3 block">
                    {t("seller.payoutMethod")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Select value={payoutMethod} onValueChange={setPayoutMethod} required>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder={t("seller.ph.payoutMethod")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Zelle">Zelle</SelectItem>
                      <SelectItem value="Wise">Wise</SelectItem>
                      <SelectItem value="Bank wire">Bank wire</SelectItem>
                      <SelectItem value="PayPal">PayPal</SelectItem>
                      <SelectItem value="USDC">USDC</SelectItem>
                      <SelectItem value="Alipay">Alipay (支付宝)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-yellow-700 dark:text-yellow-400 mt-2 font-medium">
                    {t("seller.payoutFeeNote")}
                  </p>
                </div>
                
                <div>
                  <Label htmlFor="paymentAddress" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("seller.paymentAddress")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Textarea 
                    id="paymentAddress" 
                    name="paymentAddress"
                    required 
                    className="bg-background min-h-[120px] resize-y"
                    placeholder={t("seller.ph.paymentAddress")}
                    rows={5}
                  />
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {t("seller.paymentAddress.note")}
                  </p>
                </div>
              </div>
            </div>

            {/* Item List */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("buyer.section.items")}
              </h3>
              
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_auto_auto] gap-3 text-xs font-semibold text-muted-foreground">
                  <div>{t("buyer.itemName")}</div>
                  <div className="w-32">{t("seller.itemPrice")}</div>
                  <div className="w-10"></div>
                </div>
                
                {items.map((item, index) => (
                  <div key={index} className="grid grid-cols-[1fr_auto_auto] gap-3">
                    <Input 
                      value={item.name}
                      onChange={(e) => updateItem(index, "name", e.target.value)}
                      required 
                      className="bg-background"
                      placeholder={t("buyer.ph.itemName")}
                    />
                    <Input 
                      value={item.price}
                      onChange={(e) => updateItem(index, "price", e.target.value)}
                      required 
                      className="bg-background w-32"
                      placeholder="$0.00"
                    />
                    {items.length > 1 ? (
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon"
                        onClick={() => removeItem(index)}
                        className="shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        ×
                      </Button>
                    ) : (
                      <div className="w-10"></div>
                    )}
                  </div>
                ))}
                
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={addItem}
                  size="sm"
                  className="mt-2"
                >
                  {t("btn.addItem")}
                </Button>
              </div>
            </div>

            {/* File Upload */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("seller.section.photos")}
              </h3>
              
              <Label className="text-sm font-semibold text-foreground mb-3 block">
                {t("seller.photos.label")}<span className="text-destructive ml-0.5">*</span>
              </Label>
              
              <div className="space-y-3">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary hover:bg-muted/30 transition-colors"
                >
                  <Upload className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-sm font-medium text-foreground mb-1">
                    {t("seller.photos.browse")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("seller.photos.hint")}
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </div>

                {uploadedFiles.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-foreground">
                      {t("seller.photos.uploaded").replace("{n}", String(uploadedFiles.length))}
                    </p>
                    {uploadedFiles.map((file, index) => (
                      <div 
                        key={index}
                        className="flex items-center justify-between bg-muted/50 rounded-lg p-3"
                      >
                        <span className="text-sm text-foreground truncate flex-1">
                          {file.name}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeFile(index)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 ml-2"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Additional Notes */}
            <div>
              <Label htmlFor="notes" className="text-sm font-semibold text-foreground mb-2 block">
                {t("buyer.section.notes")}
              </Label>
              <Textarea 
                id="notes" 
                name="notes"
                className="bg-background min-h-28"
                placeholder={t("buyer.ph.notes")}
              />
            </div>

            {/* Agreement */}
            <div className="bg-muted/40 rounded-lg p-5 border border-border/50">
              <h3 className="text-base font-bold text-foreground mb-2">{t("buyer.section.terms")}</h3>
              <p className="text-sm text-muted-foreground mb-3">
                {t("seller.terms.desc")}
              </p>
              <a
                href="https://epicardz.com/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary underline hover:text-primary/80 mb-4 block"
              >
                {t("buyer.terms.link")}
              </a>
              <p className="text-xs text-muted-foreground mb-4">{t("buyer.terms.updated")}</p>
              <div className="flex items-start gap-3">
                <Checkbox 
                  id="terms" 
                  checked={agreedToTerms}
                  onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
                  className="mt-1"
                />
                <Label htmlFor="terms" className="text-sm font-medium cursor-pointer leading-relaxed">
                  {t("buyer.terms.agree")}{" "}
                  <a
                    href="https://epicardz.com/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline hover:text-primary/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {t("buyer.terms.agreeLinkText")}
                  </a>
                  <span className="text-destructive ml-1">*</span>
                </Label>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-6 border-t border-border">
              <Button 
                type="submit" 
                className="w-full md:w-auto px-16 text-base font-semibold"
                size="lg"
                disabled={submitMutation.isPending}
              >
                {submitMutation.isPending ? t("btn.submitting") : t("btn.submitAgreement")}
              </Button>
            </div>
          </div>
        </form>
      </main>

      {/* Footer */}
      <footer className="mt-12 py-6 border-t border-border bg-card">
        <div className="max-w-7xl mx-auto px-4">
          <p className="text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} Epicardz LLC. {t("footer.rights")}
          </p>
        </div>
      </footer>
    </div>
  );
}
