import { Helmet } from "react-helmet-async";
import { useState, useEffect } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Search, Bookmark, Sparkles, Loader2, HelpCircle } from "lucide-react";
import { Input } from "@stipendariet/ui";
import { Button } from "@stipendariet/ui";
import { Badge } from "@stipendariet/ui";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@stipendariet/ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@stipendariet/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@stipendariet/ui";
import { useAuth } from "@/contexts/AuthContext";
import { SITE_URL, DEFAULT_OG_IMAGE } from "@/lib/page-metadata";

// Types for matching API response
interface MatchedFoundation {
  id?: number;
  foundation_id: number;
  foundation: {
    id: number;
    foundation_id: number;
    name: string;
    summary: string | null;
    translated_purpose: string | null;
    purpose: string | null;
    category: string | null;
    orgnr: string | null;
    tags: string[] | null;
    address: string | null;
    postnr: string | null;
    postort: string | null;
    last_updated?: string;
  };
  similarity_score: number;
}

const ITEMS_PER_PAGE = 50;

export interface MatchingProps {
  saveMode?: boolean;
  generateMode?: boolean;
  matchId?: number;
}

export default function Matching({ saveMode, generateMode, matchId }: MatchingProps) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [grants, setGrants] = useState<MatchedFoundation[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || "",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [countyFilter, setCountyFilter] = useState<string>(
    searchParams.get("county") || "all",
  );
  const [categories, setCategories] = useState<string[]>(["all"]);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showAuthRedirect, setShowAuthRedirect] = useState(false);
  const [redirectAfterAuth, setRedirectAfterAuth] = useState(location.pathname);
  const [savedGrantIds, setSavedGrantIds] = useState<Set<string>>(new Set());

  const fetchMatchingGrants = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || "/api"}/foundations/matching`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            needs: searchQuery || undefined,
            category: categoryFilter !== "all" ? categoryFilter : undefined,
            county: countyFilter !== "all" ? countyFilter : undefined,
            limit: ITEMS_PER_PAGE,
          }),
        },
      );
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setGrants(data.grants);
      setCategories(["all", ...data.categories]);
    } catch (error) {
      console.error("Error loading matching grants:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatchingGrants();
  }, [searchQuery, categoryFilter, countyFilter]);

  const toggleSave = async (grantId: string) => {
    if (!isAuthenticated) {
      setRedirectAfterAuth(location.pathname);
      setShowAuthRedirect(true);
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    try {
      // TODO: wire up saveGrant API (stub — no real API call yet)
    } catch (error) {
      console.error("Error toggling saved grant", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerate = async (grantId: string) => {
    if (!isAuthenticated) {
      setRedirectAfterAuth(`/matching/generate/${grantId}`);
      setShowAuthRedirect(true);
      return;
    }
    if (isGenerating) return;
    setIsGenerating(true);
    try {
      // TODO: wire up generateApplication API (stub — no real API call yet)
    } catch (error) {
      console.error("Error generating application", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAuthRedirect = () => {
    window.location.href = `/auth?redirect=${encodeURIComponent(redirectAfterAuth)}`;
  };

  const handleCloseAuthRedirect = () => {
    setShowAuthRedirect(false);
  };

  return (
    <>
      <Helmet>
        <title>Matcha dina behov med rätt stipendier | StipendieAssistenten</title>
        <meta name="description" content="Låt vår AI hjälpa dig hitta stipendier som matchar dina och din familjs behov. Personliga förslag baserat på din profil." />
        <link rel="canonical" href={`${SITE_URL}/matching`} />
        <meta property="og:title" content="Matcha dina behov med rätt stipendier | StipendieAssistenten" />
        <meta property="og:description" content="Låt vår AI hjälpa dig hitta stipendier som matchar dina och din familjs behov." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={`${SITE_URL}/matching`} />
        <meta property="og:image" content={DEFAULT_OG_IMAGE} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Matcha dina behov med rätt stipendier | StipendieAssistenten" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@StipendieAss" />
      </Helmet>

      {showAuthRedirect && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg p-6 max-w-sm">
            <h3 className="text-lg font-semibold mb-2">Logga in för att spara</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Du måste logga in för att spara stipendier eller generera ansökningar.
            </p>
            <div className="flex gap-2">
              <Button onClick={handleAuthRedirect} className="flex-1">
                Logga in
              </Button>
              <Button variant="outline" onClick={handleCloseAuthRedirect}>
                Avbryt
              </Button>
            </div>
          </div>
        </div>
      )}
      
      <div className="container mx-auto py-8 px-4 space-y-6">
        {/* Explanation of what semantic matching does */}
        <div className="bg-muted/50 rounded-lg p-4 mb-6">
          <h3 className="font-medium mb-2 flex items-center gap-2">
            <HelpCircle className="h-4 w-4" />
            Så fungerar matchningen
          </h3>
          <p className="text-sm text-muted-foreground space-y-2">
            Vi använder AI för att matcha stipendier mot ditt behov. 
            Ange en beskrivning av ditt ärende eller behov, och vi hittar 
            stipendier vars syfte är mest relevanta för dig.
            <br />
            Resultaten sorteras efter likhet med ditt behov – inte alfabetiskt.
          </p>
        </div>
        
        <div className="flex flex-col gap-4">
          <h1 className="text-3xl font-bold">Matcha stipendier</h1>
          <p className="text-muted-foreground">
            Beskriv ditt behov och låt AI:hun slå upp relevanta stipendier.
          </p>
        </div>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Sök stipendier..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Kategori" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat === "all" ? "Alla Kategorier" : cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={countyFilter} onValueChange={setCountyFilter}>
            <SelectTrigger className="w-full md:w-32">
              <SelectValue placeholder="Län" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alla län</SelectItem>
              <SelectItem value="SE-K">Skåne</SelectItem>
              <SelectItem value="SE-AB">Stockholms län</SelectItem>
              <SelectItem value="SE-O">Västra Götaland</SelectItem>
              <SelectItem value="SE-C">Östergötlands län</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {loading ? (
          <div className="text-center py-12">Hittar matchningar...</div>
        ) : grants.length === 0 ? (
          <div className="text-center py-12 space-y-4">
            <p className="text-muted-foreground">
              Inga stipendier matchade ditt behov. Detta kan handla om:
            </p>
            <ul className="text-sm text-muted-foreground text-left max-w-md mx-auto list-disc list-inside space-y-1">
              <li>Beskrivningen är för allmän eller för specifik</li>
              <li>Sökkriterier är för strikta (kategori/län)</li>
              <li>Inga stipendier uppfyller din tröskel för likhet</li>
            </ul>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button asChild variant="outline">
                <Link to="/grants">
                  Visa alla stipendier
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/grants">
                  Gå till stipendisök
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="text-sm text-muted-foreground mb-2">
              {grants.length} stipendier hittades • Sorterade efter relevans
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {grants.map((match) => {
                const grant = match.foundation;
                const similarityPercent = Math.round(match.similarity_score * 100);
                return (
                <Card
                  key={match.id || grant.foundation_id}
                  className="flex flex-col hover:shadow-lg transition-shadow"
                >
                  <CardHeader>
                    <div className="flex items-start justify-between mb-2">
                      <Badge variant="secondary">{match.category || grant.category}</Badge>
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge variant="outline" className="cursor-help">
                              {similarityPercent}% träff
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Hur väl ditt ärende matchar stipendien</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={isSaving}
                          onClick={() =>
                            toggleSave(`${match.id || grant.foundation_id}`)
                          }
                          aria-label={savedGrantIds.has(`${match.id || grant.foundation_id}`) ? `Ta bort ${grant.name} från sparade` : `Spara ${grant.name}`}
                        >
                          {savedGrantIds.has(`${match.id || grant.foundation_id}`) ? (
                            <Bookmark className="h-4 w-4 fill-current" aria-hidden="true" />
                          ) : (
                            <Bookmark className="h-4 w-4" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <CardTitle className="line-clamp-2">{grant.name}</CardTitle>
                    <CardDescription className="line-clamp-2">
                      {grant.summary}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Stiftelse-id:</span>
                        <span className="font-medium font-mono text-xs">{grant.foundation_id}</span>
                      </div>
                      {(grant.orgnr || grant.address) && (
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="text-muted-foreground cursor-help block">
                                {grant.orgnr ? `Org.nr: ${grant.orgnr}` : ''}
                                {grant.address ? ` • ${grant.address}, ${grant.postnr} ${grant.postort}` : ''}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              {grant.translated_purpose || grant.purpose}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                      {grant.tags && grant.tags.length > 0 && (
                        <div className="mt-2">
                          <div className="flex flex-wrap gap-1">
                            {grant.tags.map((tag) => (
                              <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter>
                    <Button asChild className="flex-1">
                      <Link to={`/grants/foundation-${grant.foundation_id || grant.id}`}>Läs mer</Link>
                    </Button>
                    {generateMode ? (
                      <Button
                        variant="outline"
                        onClick={() => handleGenerate(`${grant.foundation_id || grant.id}`)}
                        disabled={isGenerating}
                      >
                        {isGenerating ? "Genererar..." : "Generera ansökan"}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => handleGenerate(`${grant.foundation_id || grant.id}`)}
                        disabled={isGenerating || !isAuthenticated}
                        title={!isAuthenticated ? "Logga in för att generera ansökan" : "Generera AI-assisterad ansökan"}
                      >
                        {isGenerating ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Genererar...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4 mr-2" />
                            Generera ansökan
                          </>
                        )}
                      </Button>
                    )}
                  </CardFooter>
                </Card>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}