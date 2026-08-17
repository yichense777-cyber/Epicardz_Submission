import { Button } from "@/components/ui/button";
import { LangToggle } from "@/components/LangToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import { Link } from "wouter";
import { FileText, ShoppingCart, Trophy } from "lucide-react";

export default function Home() {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-background">
      {/* Header with Logo */}
      <header className="bg-card border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6">
          <div className="flex items-center justify-between">
            <div className="flex-1" />
            <img 
              src="/images/epicardz-logo.png" 
              alt="Epicardz" 
              className="h-12 sm:h-16 md:h-20 w-auto"
            />
            <div className="flex-1 flex justify-end">
              <LangToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-3 sm:px-4 py-8 sm:py-16">
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            {t("home.title")}
          </h1>
          <p className="text-lg text-muted-foreground">
            {t("home.subtitle")}
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4 sm:gap-6 md:gap-8">
          {/* Buyer Form Card */}
          <Link href="/buyer">
            <div className="bg-card rounded-lg shadow-lg border-2 border-border hover:border-primary transition-all p-5 sm:p-8 cursor-pointer group">
              <div className="flex justify-center mb-6">
                <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <ShoppingCart className="w-10 h-10 text-primary" />
                </div>
              </div>
              
              <h2 className="text-2xl font-bold text-foreground mb-3 text-center">
                {t("home.buyer.title")}
              </h2>
              
              <p className="text-muted-foreground text-center mb-6">
                {t("home.buyer.desc")}
              </p>
              
              <Button className="w-full" size="lg">
                {t("home.buyer.btn")}
              </Button>
            </div>
          </Link>

          {/* Seller Form Card */}
          <Link href="/seller">
            <div className="bg-card rounded-lg shadow-lg border-2 border-border hover:border-primary transition-all p-5 sm:p-8 cursor-pointer group">
              <div className="flex justify-center mb-6">
                <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <FileText className="w-10 h-10 text-primary" />
                </div>
              </div>
              
              <h2 className="text-2xl font-bold text-foreground mb-3 text-center">
                {t("home.seller.title")}
              </h2>
              
              <p className="text-muted-foreground text-center mb-6">
                {t("home.seller.desc")}
              </p>
              
              <Button className="w-full" size="lg">
                {t("home.seller.btn")}
              </Button>
            </div>
          </Link>

          {/* Fanatics Auction Form Card */}
          <Link href="/fanatics">
            <div className="bg-card rounded-lg shadow-lg border-2 border-border hover:border-primary transition-all p-5 sm:p-8 cursor-pointer group">
              <div className="flex justify-center mb-6">
                <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <Trophy className="w-10 h-10 text-primary" />
                </div>
              </div>
              
              <h2 className="text-2xl font-bold text-foreground mb-3 text-center">
                {t("home.fanatics.title")}
              </h2>
              
              <p className="text-muted-foreground text-center mb-6">
                {t("home.fanatics.desc")}
              </p>
              
              <Button className="w-full" size="lg">
                {t("home.fanatics.btn")}
              </Button>
            </div>
          </Link>
        </div>

        <div className="mt-12 text-center">
          <p className="text-sm text-muted-foreground">
            Miko Collectibles and Analytics LLC (DBA EpiCardz)
          </p>
          <p className="text-sm text-muted-foreground">
            10030 Green Level Church Rd, Suite 802-222, Cary, NC 27519
          </p>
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
