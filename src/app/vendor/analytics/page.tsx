"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  TrendingDown, 
  Star, 
  Zap, 
  Clock, 
  DollarSign, 
  Users,
  Award,
  AlertCircle,
  ArrowUpRight,
  TrendingUpIcon,
} from "lucide-react";
import { useVendorAnalytics, useCategoryComparison, useVendorBadges } from "@/hooks/use-vendor-analytics";
import { formatCurrency, formatNumber } from "@/lib/utils";
import Link from "next/link";

export default function VendorAnalyticsPage() {
  const {
    analytics,
    badges,
    ranking,
    rankingFactors,
    summary,
    isLoading,
  } = useVendorAnalytics(30);

  const { getComparison, isLoading: isLoadingComparison } = useCategoryComparison();
  const { getBadgeDisplayInfo } = useVendorBadges();

  const responseRateComparison = getComparison("responseRate");
  const acceptanceRateComparison = getComparison("acceptanceRate");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Track your performance and grow your business
          </p>
        </div>
        {ranking && (
          <Card className="px-4 py-2">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Your rank:</span>
              <Badge variant="secondary" className="text-lg">
                #{ranking.vendorRank}
              </Badge>
              <span className="text-sm text-muted-foreground">
                of {ranking.totalVendors} in {ranking.category}
              </span>
            </div>
          </Card>
        )}
      </div>

      {/* Badges Section */}
      {badges.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5" />
              Your Badges
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {badges.map((badge) => {
                const info = getBadgeDisplayInfo(badge.type);
                if (!info) return null;
                
                return (
                  <Badge
                    key={badge.type}
                    className={`${info.color} text-white px-3 py-1.5`}
                    title={info.description}
                  >
                    {info.label}
                  </Badge>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Response Rate"
          value={summary ? `${summary.responseRate.toFixed(1)}%` : "-"}
          icon={<Zap className="h-4 w-4" />}
          trend={responseRateComparison?.percentDiff}
          isLoading={isLoading.summary || isLoadingComparison}
          description="vs. category average"
        />
        <MetricCard
          title="Acceptance Rate"
          value={summary ? `${summary.acceptanceRate.toFixed(1)}%` : "-"}
          icon={<TrendingUpIcon className="h-4 w-4" />}
          trend={acceptanceRateComparison?.percentDiff}
          isLoading={isLoading.summary || isLoadingComparison}
          description="vs. category average"
        />
        <MetricCard
          title="Avg Response Time"
          value={summary?.avgResponseTimeMinutes 
            ? `${Math.round(summary.avgResponseTimeMinutes / 60)}h` 
            : "N/A"}
          icon={<Clock className="h-4 w-4" />}
          isLoading={isLoading.summary}
        />
        <MetricCard
          title="Revenue (30d)"
          value={summary ? formatCurrency(summary.totalRevenue) : "-"}
          icon={<DollarSign className="h-4 w-4" />}
          isLoading={isLoading.summary}
        />
      </div>

      {/* Detailed Stats */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Performance Metrics */}
        <Card>
          <CardHeader>
            <CardTitle>Performance Metrics</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Booking Requests</span>
                <span className="font-medium">{summary?.totalRequests || 0}</span>
              </div>
              <Progress value={Math.min((summary?.totalRequests || 0) / 10 * 100, 100)} />
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Responses Sent</span>
                <span className="font-medium">{summary?.totalResponses || 0}</span>
              </div>
              <Progress value={summary?.responseRate || 0} />
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Bookings Accepted</span>
                <span className="font-medium">{summary?.totalAcceptances || 0}</span>
              </div>
              <Progress value={summary?.acceptanceRate || 0} />
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Total Bookings</p>
                <p className="text-2xl font-bold">{summary?.totalBookings || 0}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Booking Value</p>
                <p className="text-2xl font-bold">
                  {formatCurrency(summary?.avgBookingValue || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Ranking Factors */}
        <Card>
          <CardHeader>
            <CardTitle>Ranking Factors</CardTitle>
            <CardDescription>How you rank in search results</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading.factors ? (
              <div className="text-center py-4 text-muted-foreground">Loading...</div>
            ) : rankingFactors ? (
              <>
                <RankingFactorItem
                  label="Reliability Score"
                  value={`${rankingFactors.reliabilityScore.toFixed(1)}/5.0`}
                  impact={rankingFactors.reliabilityImpact}
                  score={rankingFactors.reliabilityScore * 20}
                />
                <RankingFactorItem
                  label="Response Time"
                  value={rankingFactors.responseTime 
                    ? `${Math.round(rankingFactors.responseTime)} min` 
                    : "No data"}
                  impact={rankingFactors.responseTimeImpact}
                  score={rankingFactors.responseTime && rankingFactors.responseTime < 120 ? 80 : 40}
                />
                <RankingFactorItem
                  label="Customer Rating"
                  value={rankingFactors.avgRating 
                    ? `${rankingFactors.avgRating.toFixed(1)}/5.0` 
                    : "No reviews"}
                  impact={rankingFactors.ratingImpact}
                  score={rankingFactors.avgRating ? rankingFactors.avgRating * 20 : 0}
                />
                <RankingFactorItem
                  label="Completion Rate"
                  value={`${(rankingFactors.completionRate * 100).toFixed(0)}%`}
                  impact={rankingFactors.completionImpact}
                  score={rankingFactors.completionRate * 100}
                />

                <Separator />

                <div className="space-y-2">
                  <p className="font-medium flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Tips to Improve
                  </p>
                  <ul className="text-sm text-muted-foreground space-y-1">
                    {rankingFactors.overallTips.map((tip, i) => (
                      <li key={i}>• {tip}</li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Insights & Recommendations */}
      {responseRateComparison && responseRateComparison.percentDiff < -10 && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
              <div>
                <p className="font-medium text-amber-900">Response Rate Below Average</p>
                <p className="text-sm text-amber-700 mt-1">
                  Your response rate is {Math.abs(responseRateComparison.percentDiff).toFixed(0)}% below 
                  the category average. Responding quickly can significantly improve your visibility.
                </p>
                <Link href={"/vendor/bookings" as any} className="mt-3 inline-block">
                  <Button variant="outline" size="sm">
                    View Pending Requests
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function MetricCard({
  title,
  value,
  icon,
  trend,
  isLoading,
  description,
}: {
  title: string;
  value: string;
  icon: React.ReactNode;
  trend?: number;
  isLoading: boolean;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-8 bg-muted animate-pulse rounded" />
        ) : (
          <>
            <div className="text-2xl font-bold">{value}</div>
            {trend !== undefined && (
              <div className={`flex items-center text-xs ${trend >= 0 ? "text-green-600" : "text-red-600"}`}>
                {trend >= 0 ? (
                  <TrendingUp className="h-3 w-3 mr-1" />
                ) : (
                  <TrendingDown className="h-3 w-3 mr-1" />
                )}
                {Math.abs(trend).toFixed(1)}% {description}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function RankingFactorItem({
  label,
  value,
  impact,
  score,
}: {
  label: string;
  value: string;
  impact: string;
  score: number;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <div>
          <p className="font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">{impact}</p>
        </div>
        <div className="text-right">
          <p className="font-medium">{value}</p>
        </div>
      </div>
      <Progress value={Math.min(score, 100)} className="h-2" />
    </div>
  );
}
