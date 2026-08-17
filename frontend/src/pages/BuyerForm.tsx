/**
 * Epicardz Consignment Form
 * Design Philosophy: Modern, clean form with distinctive layout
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
import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { generateAgreementPDF } from "@/lib/pdfGenerator";

export default function BuyerForm() {
  // The userAuth hooks provides authentication state
  // To implement login/logout functionality, simply call logout() or redirect to getLoginUrl()
  let { user, loading, error, isAuthenticated, logout } = useAuth();
  const { t } = useLanguage();

  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [items, setItems] = useState([{ name: "", price: "" }]);
  const [country, setCountry] = useState("United States");
  const [insuranceYesNo, setInsuranceYesNo] = useState<"Yes" | "No" | "">("")
  const [signatureRequired, setSignatureRequired] = useState<"Yes" | "No" | "">("")

  // Auto-lock signature to Yes when insurance is purchased
  useEffect(() => {
    if (insuranceYesNo === "Yes") {
      setSignatureRequired("Yes");
    }
  }, [insuranceYesNo]);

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

  const [lastSubmissionData, setLastSubmissionData] = useState<any>(null);
  const [, setLocation] = useLocation();

  const submitMutation = trpc.form.submit.useMutation({
    onSuccess: (data) => {
      // Store pdfUrl in sessionStorage for the success page
      sessionStorage.setItem(
        "submissionData",
        JSON.stringify({
          pdfUrl: data.pdfUrl,
          submissionId: data.submissionId,
        })
      );
      
      // Redirect to success page
      setLocation(`/success?id=${data.submissionId}`);
    },
    onError: (error) => {
      toast.error(`Failed to submit form: ${error.message}`);
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!agreedToTerms) {
      toast.error("Please agree to the terms and conditions");
      return;
    }

    const formData = new FormData(e.currentTarget);

    // Parse insurance amount or customs value
    const insuranceAmount = formData.get("insuranceAmount") as string;
    const customsValue = formData.get("customsValue") as string;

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
      insuranceYesNo: insuranceYesNo || undefined,
      insuranceAmount: insuranceAmount ? parseInt(insuranceAmount) : undefined,
      customsValue: customsValue ? parseInt(customsValue) : undefined,
      signatureRequired: signatureRequired,
      items,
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
                  {t("buyer.heading")}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-tight">{t("buyer.subheading")}</p>
              </div>
              <LangToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 py-6 sm:py-8">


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
                {t("buyer.section.address")}
              </h3>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="country" className="text-sm font-semibold text-foreground mb-2 block">
                    {t("buyer.country")} <span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder={t("buyer.ph.country")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="United States">United States</SelectItem>
                      <SelectItem value="Canada">Canada</SelectItem>
                      <SelectItem value="United Kingdom">United Kingdom</SelectItem>
                      <SelectItem value="Australia">Australia</SelectItem>
                      <SelectItem value="Afghanistan">Afghanistan</SelectItem>
                      <SelectItem value="Albania">Albania</SelectItem>
                      <SelectItem value="Algeria">Algeria</SelectItem>
                      <SelectItem value="Andorra">Andorra</SelectItem>
                      <SelectItem value="Angola">Angola</SelectItem>
                      <SelectItem value="Antigua and Barbuda">Antigua and Barbuda</SelectItem>
                      <SelectItem value="Argentina">Argentina</SelectItem>
                      <SelectItem value="Armenia">Armenia</SelectItem>
                      <SelectItem value="Austria">Austria</SelectItem>
                      <SelectItem value="Azerbaijan">Azerbaijan</SelectItem>
                      <SelectItem value="Bahamas">Bahamas</SelectItem>
                      <SelectItem value="Bahrain">Bahrain</SelectItem>
                      <SelectItem value="Bangladesh">Bangladesh</SelectItem>
                      <SelectItem value="Barbados">Barbados</SelectItem>
                      <SelectItem value="Belarus">Belarus</SelectItem>
                      <SelectItem value="Belgium">Belgium</SelectItem>
                      <SelectItem value="Belize">Belize</SelectItem>
                      <SelectItem value="Benin">Benin</SelectItem>
                      <SelectItem value="Bhutan">Bhutan</SelectItem>
                      <SelectItem value="Bolivia">Bolivia</SelectItem>
                      <SelectItem value="Bosnia and Herzegovina">Bosnia and Herzegovina</SelectItem>
                      <SelectItem value="Botswana">Botswana</SelectItem>
                      <SelectItem value="Brazil">Brazil</SelectItem>
                      <SelectItem value="Brunei">Brunei</SelectItem>
                      <SelectItem value="Bulgaria">Bulgaria</SelectItem>
                      <SelectItem value="Burkina Faso">Burkina Faso</SelectItem>
                      <SelectItem value="Burundi">Burundi</SelectItem>
                      <SelectItem value="Cabo Verde">Cabo Verde</SelectItem>
                      <SelectItem value="Cambodia">Cambodia</SelectItem>
                      <SelectItem value="Cameroon">Cameroon</SelectItem>
                      <SelectItem value="Central African Republic">Central African Republic</SelectItem>
                      <SelectItem value="Chad">Chad</SelectItem>
                      <SelectItem value="Chile">Chile</SelectItem>
                      <SelectItem value="China">China</SelectItem>
                      <SelectItem value="Colombia">Colombia</SelectItem>
                      <SelectItem value="Comoros">Comoros</SelectItem>
                      <SelectItem value="Congo (DRC)">Congo (DRC)</SelectItem>
                      <SelectItem value="Congo (Republic)">Congo (Republic)</SelectItem>
                      <SelectItem value="Costa Rica">Costa Rica</SelectItem>
                      <SelectItem value="Croatia">Croatia</SelectItem>
                      <SelectItem value="Cuba">Cuba</SelectItem>
                      <SelectItem value="Cyprus">Cyprus</SelectItem>
                      <SelectItem value="Czech Republic">Czech Republic</SelectItem>
                      <SelectItem value="Denmark">Denmark</SelectItem>
                      <SelectItem value="Djibouti">Djibouti</SelectItem>
                      <SelectItem value="Dominica">Dominica</SelectItem>
                      <SelectItem value="Dominican Republic">Dominican Republic</SelectItem>
                      <SelectItem value="Ecuador">Ecuador</SelectItem>
                      <SelectItem value="Egypt">Egypt</SelectItem>
                      <SelectItem value="El Salvador">El Salvador</SelectItem>
                      <SelectItem value="Equatorial Guinea">Equatorial Guinea</SelectItem>
                      <SelectItem value="Eritrea">Eritrea</SelectItem>
                      <SelectItem value="Estonia">Estonia</SelectItem>
                      <SelectItem value="Eswatini">Eswatini</SelectItem>
                      <SelectItem value="Ethiopia">Ethiopia</SelectItem>
                      <SelectItem value="Fiji">Fiji</SelectItem>
                      <SelectItem value="Finland">Finland</SelectItem>
                      <SelectItem value="France">France</SelectItem>
                      <SelectItem value="Gabon">Gabon</SelectItem>
                      <SelectItem value="Gambia">Gambia</SelectItem>
                      <SelectItem value="Georgia">Georgia</SelectItem>
                      <SelectItem value="Germany">Germany</SelectItem>
                      <SelectItem value="Ghana">Ghana</SelectItem>
                      <SelectItem value="Greece">Greece</SelectItem>
                      <SelectItem value="Grenada">Grenada</SelectItem>
                      <SelectItem value="Guatemala">Guatemala</SelectItem>
                      <SelectItem value="Guinea">Guinea</SelectItem>
                      <SelectItem value="Guinea-Bissau">Guinea-Bissau</SelectItem>
                      <SelectItem value="Guyana">Guyana</SelectItem>
                      <SelectItem value="Haiti">Haiti</SelectItem>
                      <SelectItem value="Honduras">Honduras</SelectItem>
                      <SelectItem value="Hong Kong">Hong Kong</SelectItem>
                      <SelectItem value="Hungary">Hungary</SelectItem>
                      <SelectItem value="Iceland">Iceland</SelectItem>
                      <SelectItem value="India">India</SelectItem>
                      <SelectItem value="Indonesia">Indonesia</SelectItem>
                      <SelectItem value="Iran">Iran</SelectItem>
                      <SelectItem value="Iraq">Iraq</SelectItem>
                      <SelectItem value="Ireland">Ireland</SelectItem>
                      <SelectItem value="Israel">Israel</SelectItem>
                      <SelectItem value="Italy">Italy</SelectItem>
                      <SelectItem value="Ivory Coast">Ivory Coast</SelectItem>
                      <SelectItem value="Jamaica">Jamaica</SelectItem>
                      <SelectItem value="Japan">Japan</SelectItem>
                      <SelectItem value="Jordan">Jordan</SelectItem>
                      <SelectItem value="Kazakhstan">Kazakhstan</SelectItem>
                      <SelectItem value="Kenya">Kenya</SelectItem>
                      <SelectItem value="Kiribati">Kiribati</SelectItem>
                      <SelectItem value="Kuwait">Kuwait</SelectItem>
                      <SelectItem value="Kyrgyzstan">Kyrgyzstan</SelectItem>
                      <SelectItem value="Laos">Laos</SelectItem>
                      <SelectItem value="Latvia">Latvia</SelectItem>
                      <SelectItem value="Lebanon">Lebanon</SelectItem>
                      <SelectItem value="Lesotho">Lesotho</SelectItem>
                      <SelectItem value="Liberia">Liberia</SelectItem>
                      <SelectItem value="Libya">Libya</SelectItem>
                      <SelectItem value="Liechtenstein">Liechtenstein</SelectItem>
                      <SelectItem value="Lithuania">Lithuania</SelectItem>
                      <SelectItem value="Luxembourg">Luxembourg</SelectItem>
                      <SelectItem value="Macau">Macau</SelectItem>
                      <SelectItem value="Madagascar">Madagascar</SelectItem>
                      <SelectItem value="Malawi">Malawi</SelectItem>
                      <SelectItem value="Malaysia">Malaysia</SelectItem>
                      <SelectItem value="Maldives">Maldives</SelectItem>
                      <SelectItem value="Mali">Mali</SelectItem>
                      <SelectItem value="Malta">Malta</SelectItem>
                      <SelectItem value="Marshall Islands">Marshall Islands</SelectItem>
                      <SelectItem value="Mauritania">Mauritania</SelectItem>
                      <SelectItem value="Mauritius">Mauritius</SelectItem>
                      <SelectItem value="Mexico">Mexico</SelectItem>
                      <SelectItem value="Micronesia">Micronesia</SelectItem>
                      <SelectItem value="Moldova">Moldova</SelectItem>
                      <SelectItem value="Monaco">Monaco</SelectItem>
                      <SelectItem value="Mongolia">Mongolia</SelectItem>
                      <SelectItem value="Montenegro">Montenegro</SelectItem>
                      <SelectItem value="Morocco">Morocco</SelectItem>
                      <SelectItem value="Mozambique">Mozambique</SelectItem>
                      <SelectItem value="Myanmar">Myanmar</SelectItem>
                      <SelectItem value="Namibia">Namibia</SelectItem>
                      <SelectItem value="Nauru">Nauru</SelectItem>
                      <SelectItem value="Nepal">Nepal</SelectItem>
                      <SelectItem value="Netherlands">Netherlands</SelectItem>
                      <SelectItem value="New Zealand">New Zealand</SelectItem>
                      <SelectItem value="Nicaragua">Nicaragua</SelectItem>
                      <SelectItem value="Niger">Niger</SelectItem>
                      <SelectItem value="Nigeria">Nigeria</SelectItem>
                      <SelectItem value="North Korea">North Korea</SelectItem>
                      <SelectItem value="North Macedonia">North Macedonia</SelectItem>
                      <SelectItem value="Norway">Norway</SelectItem>
                      <SelectItem value="Oman">Oman</SelectItem>
                      <SelectItem value="Pakistan">Pakistan</SelectItem>
                      <SelectItem value="Palau">Palau</SelectItem>
                      <SelectItem value="Palestine">Palestine</SelectItem>
                      <SelectItem value="Panama">Panama</SelectItem>
                      <SelectItem value="Papua New Guinea">Papua New Guinea</SelectItem>
                      <SelectItem value="Paraguay">Paraguay</SelectItem>
                      <SelectItem value="Peru">Peru</SelectItem>
                      <SelectItem value="Philippines">Philippines</SelectItem>
                      <SelectItem value="Poland">Poland</SelectItem>
                      <SelectItem value="Portugal">Portugal</SelectItem>
                      <SelectItem value="Qatar">Qatar</SelectItem>
                      <SelectItem value="Romania">Romania</SelectItem>
                      <SelectItem value="Russia">Russia</SelectItem>
                      <SelectItem value="Rwanda">Rwanda</SelectItem>
                      <SelectItem value="Saint Kitts and Nevis">Saint Kitts and Nevis</SelectItem>
                      <SelectItem value="Saint Lucia">Saint Lucia</SelectItem>
                      <SelectItem value="Saint Vincent and the Grenadines">Saint Vincent and the Grenadines</SelectItem>
                      <SelectItem value="Samoa">Samoa</SelectItem>
                      <SelectItem value="San Marino">San Marino</SelectItem>
                      <SelectItem value="Sao Tome and Principe">Sao Tome and Principe</SelectItem>
                      <SelectItem value="Saudi Arabia">Saudi Arabia</SelectItem>
                      <SelectItem value="Senegal">Senegal</SelectItem>
                      <SelectItem value="Serbia">Serbia</SelectItem>
                      <SelectItem value="Seychelles">Seychelles</SelectItem>
                      <SelectItem value="Sierra Leone">Sierra Leone</SelectItem>
                      <SelectItem value="Singapore">Singapore</SelectItem>
                      <SelectItem value="Slovakia">Slovakia</SelectItem>
                      <SelectItem value="Slovenia">Slovenia</SelectItem>
                      <SelectItem value="Solomon Islands">Solomon Islands</SelectItem>
                      <SelectItem value="Somalia">Somalia</SelectItem>
                      <SelectItem value="South Africa">South Africa</SelectItem>
                      <SelectItem value="South Korea">South Korea</SelectItem>
                      <SelectItem value="South Sudan">South Sudan</SelectItem>
                      <SelectItem value="Spain">Spain</SelectItem>
                      <SelectItem value="Sri Lanka">Sri Lanka</SelectItem>
                      <SelectItem value="Sudan">Sudan</SelectItem>
                      <SelectItem value="Suriname">Suriname</SelectItem>
                      <SelectItem value="Sweden">Sweden</SelectItem>
                      <SelectItem value="Switzerland">Switzerland</SelectItem>
                      <SelectItem value="Syria">Syria</SelectItem>
                      <SelectItem value="Taiwan">Taiwan</SelectItem>
                      <SelectItem value="Tajikistan">Tajikistan</SelectItem>
                      <SelectItem value="Tanzania">Tanzania</SelectItem>
                      <SelectItem value="Thailand">Thailand</SelectItem>
                      <SelectItem value="Timor-Leste">Timor-Leste</SelectItem>
                      <SelectItem value="Togo">Togo</SelectItem>
                      <SelectItem value="Tonga">Tonga</SelectItem>
                      <SelectItem value="Trinidad and Tobago">Trinidad and Tobago</SelectItem>
                      <SelectItem value="Tunisia">Tunisia</SelectItem>
                      <SelectItem value="Turkey">Turkey</SelectItem>
                      <SelectItem value="Turkmenistan">Turkmenistan</SelectItem>
                      <SelectItem value="Tuvalu">Tuvalu</SelectItem>
                      <SelectItem value="Uganda">Uganda</SelectItem>
                      <SelectItem value="Ukraine">Ukraine</SelectItem>
                      <SelectItem value="United Arab Emirates">United Arab Emirates</SelectItem>
                      <SelectItem value="Uruguay">Uruguay</SelectItem>
                      <SelectItem value="Uzbekistan">Uzbekistan</SelectItem>
                      <SelectItem value="Vanuatu">Vanuatu</SelectItem>
                      <SelectItem value="Vatican City">Vatican City</SelectItem>
                      <SelectItem value="Venezuela">Venezuela</SelectItem>
                      <SelectItem value="Vietnam">Vietnam</SelectItem>
                      <SelectItem value="Yemen">Yemen</SelectItem>
                      <SelectItem value="Zambia">Zambia</SelectItem>
                      <SelectItem value="Zimbabwe">Zimbabwe</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {country !== "United States" && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                    <p className="text-sm font-semibold text-yellow-900 dark:text-yellow-200 mb-2">
                      {t("buyer.intlNotice.title")}
                    </p>
                    <p className="text-xs text-yellow-800 dark:text-yellow-300">
                      {t("buyer.intlNotice.body")}
                    </p>
                  </div>
                )}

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

            {/* Contact Information - Two Column Layout */}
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

            {/* Shipping Options */}
            <div>
              <h3 className="text-lg font-bold text-foreground mb-6 pb-2 border-b-2 border-primary/20">
                {t("buyer.section.shipping")}
              </h3>
              
              <div className="bg-muted/30 rounded-lg p-5 space-y-5">
                {country === "United States" ? (
                  <div>
                    <Label className="text-sm font-semibold text-foreground mb-3 block">
                      {t("buyer.insurance")}<span className="text-destructive ml-0.5">*</span>
                    </Label>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <div className="flex rounded-lg border border-input overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setInsuranceYesNo("Yes")}
                            className={`flex-1 py-2 text-sm font-semibold transition-colors ${
                              insuranceYesNo === "Yes"
                                ? "bg-primary text-primary-foreground"
                                : "bg-background text-foreground hover:bg-muted"
                            }`}
                          >
                            {t("btn.yes")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setInsuranceYesNo("No")}
                            className={`flex-1 py-2 text-sm font-semibold transition-colors border-l border-input ${
                              insuranceYesNo === "No"
                                ? "bg-primary text-primary-foreground"
                                : "bg-background text-foreground hover:bg-muted"
                            }`}
                          >
                            {t("btn.no")}
                          </button>
                        </div>
                      </div>
                      <div>
                        <Input 
                          id="insuranceAmount" 
                          name="insuranceAmount"
                          type="number"
                          min="0"
                          max="10000"
                          className="bg-background"
                          placeholder={t("buyer.ph.insurance")}
                          onInput={(e) => {
                            const input = e.target as HTMLInputElement;
                            if (parseInt(input.value) > 10000) {
                              input.value = "10000";
                            }
                          }}
                        />
                        <p className="text-xs text-muted-foreground mt-1.5">
                          {t("buyer.insurance.max")}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <Label htmlFor="customsValue" className="text-sm font-semibold text-foreground mb-2 block">
                      {t("buyer.customs")}<span className="text-destructive ml-0.5">*</span>
                    </Label>
                    <Input 
                      id="customsValue" 
                      name="customsValue"
                      type="number"
                      min="0"
                      required
                      className="bg-background"
                      placeholder={t("buyer.ph.customs")}
                    />
                    <p className="text-xs text-muted-foreground mt-1.5">
                      {t("buyer.customs.note")}
                    </p>
                  </div>
                )}
                
                <div>
                  <Label className="text-sm font-semibold text-foreground mb-3 block">
                    {t("buyer.signature")}<span className="text-destructive ml-0.5">*</span>
                  </Label>
                  <div className={`flex rounded-lg border overflow-hidden ${
                    insuranceYesNo === "Yes" ? "border-input opacity-70" : "border-input"
                  }`}>
                    <button
                      type="button"
                      onClick={() => insuranceYesNo !== "Yes" && setSignatureRequired("Yes")}
                      disabled={insuranceYesNo === "Yes"}
                      className={`flex-1 py-2 text-sm font-semibold transition-colors ${
                        signatureRequired === "Yes"
                          ? "bg-primary text-primary-foreground"
                          : "bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {t("btn.yes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => insuranceYesNo !== "Yes" && setSignatureRequired("No")}
                      disabled={insuranceYesNo === "Yes"}
                      className={`flex-1 py-2 text-sm font-semibold transition-colors border-l border-input ${
                        signatureRequired === "No"
                          ? "bg-primary text-primary-foreground"
                          : insuranceYesNo === "Yes"
                          ? "bg-background text-muted-foreground cursor-not-allowed"
                          : "bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {t("btn.no")}
                    </button>
                  </div>
                  {insuranceYesNo === "Yes" ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1.5 font-medium">
                      {t("buyer.signature.lockedByInsurance")}
                    </p>
                  ) : country === "United States" && (
                    <p className="text-xs text-muted-foreground mt-1.5">
                      {t("buyer.signature.note")}
                    </p>
                  )}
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
                  <div className="w-32">{t("buyer.itemPrice")}</div>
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
                {t("buyer.terms.desc")}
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
