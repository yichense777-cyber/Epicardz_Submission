/**
 * EpiCardz X Fanatics Collect Weekly Auction Submission Form
 * Mirrors the JotForm at https://form.jotform.com/260414521772048
 */

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LangToggle } from "@/components/LangToggle";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/contexts/LanguageContext";
import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Upload, X, Plus, Trash2, MapPin, Mail } from "lucide-react";
import imageCompression from "browser-image-compression";

interface CardDetail {
  cardName: string;
  gradingCompany: string;
  grade: string;
  certNumber: string;
}

export default function FanaticsForm() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [cardDetails, setCardDetails] = useState<CardDetail[]>([{ cardName: "", gradingCompany: "", grade: "", certNumber: "" }]);
  const [payoutMethod, setPayoutMethod] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Card detail row handlers
  const addCardRow = () => {
    setCardDetails([...cardDetails, { cardName: "", gradingCompany: "", grade: "", certNumber: "" }]);
  };

  const removeCardRow = (index: number) => {
    if (cardDetails.length > 1) {
      setCardDetails(cardDetails.filter((_, i) => i !== index));
    }
  };

  const updateCardDetail = (index: number, field: keyof CardDetail, value: string) => {
    const updated = [...cardDetails];
    updated[index][field] = value;
    setCardDetails(updated);
  };

  // File upload handlers
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setUploadedFiles(prev => [...prev, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    setUploadedFiles(uploadedFiles.filter((_, i) => i !== index));
  };

  const submitMutation = trpc.fanatics.submitFanatics.useMutation({
    onSuccess: (data: { submissionId: number; pdfUrl?: string }) => {
      setIsSubmitting(false);
      // Save pdfUrl to sessionStorage so the success page can offer direct download
      sessionStorage.setItem("submissionData", JSON.stringify({ pdfUrl: data.pdfUrl, formType: "fanatics" }));
      setLocation(`/success?id=${data.submissionId}&type=fanatics`);
    },
    onError: (error: { message: string }) => {
      setIsSubmitting(false);
      toast.error(`Failed to submit form: ${error.message}`);
    },
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validate at least one card has a name
    const filledCards = cardDetails.filter(c => c.cardName.trim());
    if (filledCards.length === 0) {
      toast.error(t("fanatics.err.noCard") || "Please enter at least one card name in the Card Details section");
      return;
    }

    if (!agreedToTerms) {
      toast.error(t("fanatics.err.terms") || "Please agree to the terms and conditions");
      return;
    }

    if (!payoutMethod) {
      toast.error(t("fanatics.err.payout") || "Please select a payout method");
      return;
    }

    if (uploadedFiles.length === 0) {
      toast.error(t("fanatics.err.photos") || "Please upload at least one photo of your items");
      return;
    }

    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);

    // Compress and convert files to base64
    const compressionOptions = {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 1200,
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
      email: formData.get("email") as string,
      instagram: (formData.get("instagram") as string) || undefined,
      cardDetails: cardDetails.filter(c => c.cardName || c.gradingCompany || c.certNumber),
      totalEstimatedValue: formData.get("totalEstimatedValue") as string,
      itemPhotos: fileDataArray,
      shippingTrackingNumber: formData.get("shippingTrackingNumber") as string,
      payoutMethod,
      paymentInfo: formData.get("paymentInfo") as string,
      agreedToTerms,
    };

    submitMutation.mutate(submissionData);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header with Logo */}
      <header className="bg-card border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 sm:py-6">
          <div className="flex items-center justify-between gap-2">
            <img
              src="/images/epicardz-logo.png"
              alt="Epicardz"
              className="h-9 sm:h-12 md:h-16 w-auto flex-shrink-0 max-w-[45%]"
            />
            <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-4 min-w-0">
              <div className="text-right min-w-0">
                <h1 className="text-sm sm:text-xl md:text-2xl font-bold text-foreground leading-tight">
                  {t("fanatics.heading")}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-tight">{t("fanatics.subheading")}</p>
              </div>
              <LangToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
        {/* Page Title */}
        <div className="mb-8 text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
            {t("fanatics.title")}
          </h2>
          <p className="text-lg text-muted-foreground">{t("fanatics.subtitle")}</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-6">

            {/* Section 1: Personal Information */}
            <div className="bg-card rounded-lg shadow-sm border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-1 pb-2 border-b-2 border-primary/20">
                {t("fanatics.section.personal")}
              </h3>
              <p className="text-sm text-muted-foreground mb-5">{t("fanatics.personal.desc")}</p>

              <div className="space-y-4">
                {/* Full Name */}
                <div>
                  <Label className="text-sm font-semibold text-foreground mb-2 block">
                    {t("fanatics.fullName")} <span className="text-destructive">*</span>
                  </Label>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Input
                        name="firstName"
                        required
                        className="bg-background"
                        placeholder={t("fanatics.firstName")}
                      />
                      <p className="text-xs text-muted-foreground mt-1">{t("fanatics.firstName")}</p>
                    </div>
                    <div>
                      <Input
                        name="lastName"
                        required
                        className="bg-background"
                        placeholder={t("fanatics.lastName")}
                      />
                      <p className="text-xs text-muted-foreground mt-1">{t("fanatics.lastName")}</p>
                    </div>
                  </div>
                </div>

                {/* Email */}
                <div>
                  <Label htmlFor="email" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("fanatics.email")} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    className="bg-background"
                    placeholder="example@example.com"
                  />
                </div>

                {/* Instagram */}
                <div>
                  <Label htmlFor="instagram" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("fanatics.instagram")}
                  </Label>
                  <Input
                    id="instagram"
                    name="instagram"
                    className="bg-background"
                    placeholder={t("fanatics.ph.instagram")}
                  />
                  <p className="text-xs text-muted-foreground mt-1">@AlexPTCG</p>
                </div>
              </div>
            </div>

            {/* Section 2: Consignment Details */}
            <div className="bg-card rounded-lg shadow-sm border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-1 pb-2 border-b-2 border-primary/20">
                {t("fanatics.section.consignment")}
              </h3>
              <p className="text-sm font-medium text-amber-600 dark:text-amber-400 mb-5">
                {t("fanatics.consignment.notice")}
              </p>

              {/* Card Details Table */}
              <div className="mb-6">
                <Label className="text-sm font-semibold text-foreground mb-3 block">
                  {t("fanatics.cardDetails")} <span className="text-destructive">*</span>
                </Label>
                <p className="text-sm text-muted-foreground mb-3">
                  {t("fanatics.cardDetails.desc")}
                </p>

                {/* Desktop table header — hidden on mobile */}
                <div className="hidden sm:block border border-border rounded-lg overflow-hidden">
                  <div className="grid grid-cols-[1fr_150px_90px_140px_40px] gap-0 bg-muted/50 border-b border-border">
                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t("fanatics.col.cardName")}</div>
                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide border-l border-border">{t("fanatics.col.gradingCompany")}</div>
                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide border-l border-border">{t("fanatics.col.grade")}</div>
                    <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide border-l border-border">{t("fanatics.col.certNumber")}</div>
                    <div className="px-3 py-2 border-l border-border"></div>
                  </div>
                  {cardDetails.map((card, index) => (
                    <div key={index} className="grid grid-cols-[1fr_150px_90px_140px_40px] gap-0 border-b border-border last:border-b-0">
                      <div className="p-2">
                        <Input
                          value={card.cardName}
                          onChange={(e) => updateCardDetail(index, "cardName", e.target.value)}
                          className="bg-background border-0 shadow-none focus-visible:ring-0 h-8 text-sm"
                          placeholder={t("fanatics.ph.cardName")}
                        />
                      </div>
                      <div className="p-2 border-l border-border">
                        <Select
                          value={card.gradingCompany}
                          onValueChange={(val) => updateCardDetail(index, "gradingCompany", val)}
                        >
                          <SelectTrigger className="bg-background border-0 shadow-none focus:ring-0 h-8 text-sm">
                            <SelectValue placeholder={t("fanatics.ph.gradingCompany") || "Please Select"} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PSA">PSA</SelectItem>
                            <SelectItem value="BGS">BGS</SelectItem>
                            <SelectItem value="CGC">CGC</SelectItem>
                            <SelectItem value="SGC">SGC</SelectItem>
                            <SelectItem value="HGA">HGA</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="p-2 border-l border-border">
                        <Input
                          value={card.grade}
                          onChange={(e) => updateCardDetail(index, "grade", e.target.value)}
                          className="bg-background border-0 shadow-none focus-visible:ring-0 h-8 text-sm"
                          placeholder={t("fanatics.ph.grade")}
                        />
                      </div>
                      <div className="p-2 border-l border-border">
                        <Input
                          type="text"
                          value={card.certNumber}
                          onChange={(e) => updateCardDetail(index, "certNumber", e.target.value)}
                          className="bg-background border-0 shadow-none focus-visible:ring-0 h-8 text-sm"
                          placeholder={t("fanatics.ph.certNumber")}
                        />
                      </div>
                      <div className="p-2 border-l border-border flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => removeCardRow(index)}
                          disabled={cardDetails.length === 1}
                          className="text-muted-foreground hover:text-destructive disabled:opacity-30 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Mobile stacked cards — shown only on small screens */}
                <div className="sm:hidden space-y-3">
                  {cardDetails.map((card, index) => (
                    <div key={index} className="border border-border rounded-lg p-4 bg-card space-y-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          {t("fanatics.col.cardName")} #{index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCardRow(index)}
                          disabled={cardDetails.length === 1}
                          className="text-muted-foreground hover:text-destructive disabled:opacity-30 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("fanatics.col.cardName")}</label>
                        <Input
                          value={card.cardName}
                          onChange={(e) => updateCardDetail(index, "cardName", e.target.value)}
                          className="bg-background h-10 text-base"
                          placeholder={t("fanatics.ph.cardName")}
                        />
                      </div>
                      <div className="grid grid-cols-[3fr_2fr] gap-2">
                        <div>
                          <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("fanatics.col.gradingCompany")}</label>
                          <Select
                            value={card.gradingCompany}
                            onValueChange={(val) => updateCardDetail(index, "gradingCompany", val)}
                          >
                            <SelectTrigger className="bg-background h-10 text-sm w-full">
                              <SelectValue placeholder="Select" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="PSA">PSA</SelectItem>
                              <SelectItem value="BGS">BGS</SelectItem>
                              <SelectItem value="CGC">CGC</SelectItem>
                              <SelectItem value="SGC">SGC</SelectItem>
                              <SelectItem value="HGA">HGA</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("fanatics.col.grade")}</label>
                          <Input
                            value={card.grade}
                            onChange={(e) => updateCardDetail(index, "grade", e.target.value)}
                            className="bg-background h-10 text-sm"
                            placeholder={t("fanatics.ph.grade")}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground mb-1 block">{t("fanatics.col.certNumber")}</label>
                        <Input
                          type="text"
                          value={card.certNumber}
                          onChange={(e) => updateCardDetail(index, "certNumber", e.target.value)}
                          className="bg-background h-10 text-base"
                          placeholder={t("fanatics.ph.certNumber")}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addCardRow}
                  className="mt-3 gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  {t("btn.addRow")}
                </Button>
              </div>

              {/* Total Estimated Value */}
              <div className="mb-6">
                <Label htmlFor="totalEstimatedValue" className="text-sm font-semibold text-foreground mb-2 block">
                  {t("fanatics.totalValue")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="totalEstimatedValue"
                  name="totalEstimatedValue"
                  required
                  className="bg-background max-w-xs"
                  placeholder={t("fanatics.ph.totalValue")}
                />
              </div>

              {/* Photo Upload */}
              <div>
                <Label className="text-sm font-semibold text-foreground mb-2 block">
                  {t("fanatics.photos.label")} <span className="text-destructive">*</span>
                </Label>
                <p className="text-sm text-muted-foreground mb-3 leading-relaxed">
                  {t("fanatics.photos.desc")}
                </p>

                <div
                  className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/20 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground">{t("fanatics.photos.browse")}</p>
                  <p className="text-xs text-muted-foreground mt-1">{t("fanatics.photos.drag")}</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </div>

                {uploadedFiles.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {uploadedFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between bg-muted/30 rounded-md px-3 py-2">
                        <span className="text-sm text-foreground truncate">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          className="text-muted-foreground hover:text-destructive ml-2 flex-shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-2">{t("fanatics.photos.hint")}</p>
              </div>
            </div>

            {/* Section 3: Shipping Instructions */}
            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-6">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-blue-900 dark:text-blue-200 mb-3">
                    {t("fanatics.section.shipping")}
                  </h3>
                  <p className="text-sm text-blue-800 dark:text-blue-300 mb-3">
                    {t("fanatics.shipping.desc")}
                  </p>
                  <div className="bg-white dark:bg-blue-900/40 rounded-md p-3 mb-3 text-sm font-medium text-blue-900 dark:text-blue-100">
                    <p>EpiCardz MARKETPLACE ID#2481100</p>
                    <p>7560 SW DURHAM RD</p>
                    <p>TIGARD, OR, 97224</p>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-blue-700 dark:text-blue-300">
                    <Mail className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <p>
                      {t("fanatics.shipping.note")}{" "}
                      <a href="mailto:mikocollectibles@gmail.com" className="underline font-medium">
                        mikocollectibles@gmail.com
                      </a>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 4: Shipping Tracking Number */}
            <div className="bg-card rounded-lg shadow-sm border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-4 pb-2 border-b-2 border-primary/20">
                {t("fanatics.section.tracking")}
              </h3>
              <div>
                <Label htmlFor="shippingTrackingNumber" className="text-sm font-semibold text-foreground mb-2 block">
                  {t("fanatics.tracking.label")} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="shippingTrackingNumber"
                  name="shippingTrackingNumber"
                  required
                  className="bg-background"
                  placeholder={t("fanatics.ph.tracking")}
                />
              </div>
            </div>


            {/* Section 5: Payout Method */}
            <div className="bg-card rounded-lg shadow-sm border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-2 pb-2 border-b-2 border-primary/20">
                {t("fanatics.section.payoutMethod")}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {t("fanatics.payoutMethod.desc")}{" "}
                <span className="text-destructive">*</span>
              </p>

              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { value: "PayPal", labelKey: "fanatics.payout.opt.paypal" },
                  { value: "Wire Transfer", labelKey: "fanatics.payout.opt.wire" },
                  { value: "Zelle", labelKey: "fanatics.payout.opt.zelle" },
                  { value: "Crypto", labelKey: "fanatics.payout.opt.crypto" },
                  { value: "Wise", labelKey: "fanatics.payout.opt.wise" },
                ].map((option) => (
                  <label
                    key={option.value}
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      payoutMethod === option.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50 hover:bg-muted/20"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payoutMethodRadio"
                      value={option.value}
                      checked={payoutMethod === option.value}
                      onChange={() => setPayoutMethod(option.value)}
                      className="accent-primary"
                    />
                    <span className="text-sm font-medium text-foreground">{t(option.labelKey)}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Section 6: Payment Information */}
            <div className="bg-card rounded-lg shadow-sm border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-2 pb-2 border-b-2 border-primary/20">
                {t("fanatics.section.paymentInfo")}
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {t("fanatics.paymentInfo.desc")}{" "}
                <span className="text-destructive">*</span>
              </p>
              <Textarea
                name="paymentInfo"
                required
                className="bg-background min-h-[100px]"
                placeholder={t("fanatics.ph.paymentInfo")}
              />
            </div>

            {/* Section 7: Terms & Conditions */}
            <div className="bg-card rounded-lg shadow-sm border border-border p-6">
              <h3 className="text-lg font-bold text-foreground mb-4 pb-2 border-b-2 border-primary/20">
                {t("fanatics.section.terms")}
              </h3>

              <div className="bg-muted/40 rounded-lg p-4 mb-4 flex items-start gap-3">
                <svg className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <div>
                  <p className="text-sm text-foreground/80 leading-relaxed">
                    {t("fanatics.terms.desc")}{" "}
                    <a
                      href="https://epicardz.com/fanatics-agreement"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline font-medium hover:text-primary/80"
                    >
                      {t("fanatics.terms.linkText")}
                    </a>{" "}
                    {t("fanatics.terms.trailing")}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">{t("fanatics.terms.updated")}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Checkbox
                  id="terms"
                  checked={agreedToTerms}
                  onCheckedChange={(checked) => setAgreedToTerms(checked as boolean)}
                  className="mt-1"
                />
                <Label htmlFor="terms" className="text-sm font-medium cursor-pointer leading-relaxed">
                  {t("fanatics.terms.agree")}{" "}
                  <a
                    href="https://epicardz.com/fanatics-agreement"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline hover:text-primary/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {t("fanatics.terms.agreeLinkText")}
                  </a>
                  <span className="text-destructive ml-1">*</span>
                </Label>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end pb-8">
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="px-10 font-semibold"
              >
                {isSubmitting ? t("btn.submitting") : t("btn.submit")}
              </Button>
            </div>

          </div>
        </form>
      </main>
    </div>
  );
}
