import { Button } from "@/components/ui/button";
import { LangToggle } from "@/components/LangToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLocation } from "wouter";
import { CheckCircle2, Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export default function Success() {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const [isDownloading, setIsDownloading] = useState(false);
  const params = new URLSearchParams(window.location.search);
  const submissionId = params.get("id");
  const formType = params.get("type") || "buyer";

  // Get form data from sessionStorage
  const formDataStr = sessionStorage.getItem("submissionData");
  const formData = formDataStr ? JSON.parse(formDataStr) : null;
  const pdfUrl: string | undefined = formData?.pdfUrl;

  const handleDownload = async () => {
    if (!pdfUrl) {
      toast.error("PDF is not available. Please contact support.");
      return;
    }

    setIsDownloading(true);
    try {
      const response = await fetch(pdfUrl);
      if (!response.ok) throw new Error("Failed to fetch PDF");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `epicardz-${formType}-agreement-${submissionId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error("Failed to download PDF. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleNewSubmission = () => {
    sessionStorage.removeItem("submissionData");
    setLocation("/");
  };

  const headingKey =
    formType === "fanatics"
      ? "success.heading.fanatics"
      : formType === "seller"
      ? "success.heading.seller"
      : "success.heading.buyer";

  if (!submissionId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 text-center">
          <p className="text-muted-foreground mb-4">{t("success.noData")}</p>
          <Button onClick={() => setLocation("/")}>{t("success.returnToForm")}</Button>
        </div>
      </div>
    );
  }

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
                  {t(headingKey)}
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground leading-tight">{t("success.subheading")}</p>
              </div>
              <LangToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Success Message */}
      <main className="max-w-3xl mx-auto px-3 sm:px-4 py-8 sm:py-12">
        <div className="bg-card rounded-lg shadow-sm border border-border p-5 sm:p-8 md:p-12 text-center">
          <div className="flex justify-center mb-6">
            <CheckCircle2 className="w-20 h-20 text-green-500" />
          </div>

          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
            {t("success.title")}
          </h2>

          <p className="text-muted-foreground mb-2">
            {t("success.body")}
          </p>

          <p className="text-lg font-semibold text-foreground mb-8">
            {t("success.submissionId")} <span className="text-primary">{submissionId}</span>
          </p>

          {/* Fanatics-specific shipping address */}
          {formType === "fanatics" && (
            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-5 mb-6 text-left">
              <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">{t("success.shipTo")}</h3>
              <p className="text-sm text-blue-800 dark:text-blue-200 font-mono leading-relaxed">
                EpiCardz MARKETPLACE ID#2481100<br />
                7560 SW DURHAM RD<br />
                TIGARD, OR 97224
              </p>
            </div>
          )}

          <div className="bg-muted/30 rounded-lg p-6 mb-8 text-left">
            <h3 className="font-semibold text-foreground mb-3">{t("success.whatNext")}</h3>
            <ul className="space-y-2 text-sm text-foreground/80">
              <li>• {t("success.next1")}</li>
              <li>• {t("success.next2")}</li>
              <li>• {t("success.next3")}</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {pdfUrl ? (
              <Button
                onClick={handleDownload}
                disabled={isDownloading}
                size="lg"
                className="px-8"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {t("success.downloading")}
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-2" />
                    {t("success.downloadPdf")}
                  </>
                )}
              </Button>
            ) : (
              <Button
                disabled
                size="lg"
                variant="outline"
                className="px-8"
              >
                {t("success.pdfUnavailable")}
              </Button>
            )}

            <Button
              onClick={handleNewSubmission}
              variant="outline"
              size="lg"
              className="px-8"
            >
              {t("success.submitAnother")}
            </Button>
          </div>
        </div>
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
