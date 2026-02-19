"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Heart, 
  Calendar, 
  Users, 
  DollarSign, 
  CheckCircle,
  Sparkles,
  Building2,
  Utensils,
  Palette,
  Camera,
  Music,
  ArrowRight,
  Star,
  Bookmark,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { getEventTemplates, getSavedTemplates, type EventTemplate } from "@/services/event-templates";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";

const eventTypeIcons: Record<string, React.ReactNode> = {
  WEDDING: <Heart className="h-5 w-5" />,
  CORPORATE: <Building2 className="h-5 w-5" />,
  BIRTHDAY: <Sparkles className="h-5 w-5" />,
  OTHER: <Calendar className="h-5 w-5" />,
};

const serviceIcons: Record<string, React.ReactNode> = {
  VENUE: <Building2 className="h-4 w-4" />,
  CATERING: <Utensils className="h-4 w-4" />,
  DECOR: <Palette className="h-4 w-4" />,
  PHOTOGRAPHY: <Camera className="h-4 w-4" />,
  DJ: <Music className="h-4 w-4" />,
};

export default function EventTemplatesPage() {
  const [selectedTemplate, setSelectedTemplate] = useState<EventTemplate | null>(null);
  
  const { data: templates = [], isLoading: isLoadingTemplates } = useQuery({
    queryKey: ["event-templates"],
    queryFn: () => getEventTemplates(),
  });

  const { data: savedTemplates = [], isLoading: isLoadingSaved } = useQuery({
    queryKey: ["saved-templates"],
    queryFn: getSavedTemplates,
  });

  const weddingTemplates = templates.filter(t => t.eventType === "WEDDING");
  const corporateTemplates = templates.filter(t => t.eventType === "CORPORATE");
  const birthdayTemplates = templates.filter(t => t.eventType === "BIRTHDAY");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Event Templates</h1>
        <p className="text-muted-foreground mt-1">
          Choose a template to jumpstart your event planning
        </p>
      </div>

      <Tabs defaultValue="all" className="space-y-6">
        <TabsList>
          <TabsTrigger value="all">All Templates</TabsTrigger>
          <TabsTrigger value="wedding">Weddings</TabsTrigger>
          <TabsTrigger value="corporate">Corporate</TabsTrigger>
          <TabsTrigger value="birthday">Birthdays</TabsTrigger>
          {savedTemplates.length > 0 && (
            <TabsTrigger value="saved">
              Saved ({savedTemplates.length})
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="all" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {templates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onSelect={() => setSelectedTemplate(template)}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="wedding" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {weddingTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onSelect={() => setSelectedTemplate(template)}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="corporate" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {corporateTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onSelect={() => setSelectedTemplate(template)}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="birthday" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {birthdayTemplates.map((template) => (
              <TemplateCard
                key={template.id}
                template={template}
                onSelect={() => setSelectedTemplate(template)}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="saved" className="space-y-6">
          {savedTemplates.length === 0 ? (
            <EmptySavedTemplates />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {savedTemplates.map((template) => (
                <Card key={template.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{template.customName}</CardTitle>
                        <CardDescription>
                          Saved {new Date(template.createdAt).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <Bookmark className="h-5 w-5 text-primary" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Link href={(`/customer/events/create?template=${template.id}`) as any}>
                      <Button className="w-full">Use Template</Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Template Detail Modal */}
      {selectedTemplate && (
        <TemplateDetailModal
          template={selectedTemplate}
          onClose={() => setSelectedTemplate(null)}
        />
      )}
    </div>
  );
}

function TemplateCard({
  template,
  onSelect,
}: {
  template: EventTemplate;
  onSelect: () => void;
}) {
  return (
    <Card 
      className="hover:shadow-md transition-shadow cursor-pointer group"
      onClick={onSelect}
    >
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              {eventTypeIcons[template.eventType]}
            </div>
            <div>
              <CardTitle className="text-lg">{template.name}</CardTitle>
              {template.isSystemTemplate && (
                <Badge variant="secondary" className="text-xs">
                  <Star className="h-3 w-3 mr-1" />
                  Popular
                </Badge>
              )}
            </div>
          </div>
        </div>
        <CardDescription className="line-clamp-2">
          {template.description}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Users className="h-4 w-4" />
            {template.suggestedGuestRange.min}-{template.suggestedGuestRange.max} guests
          </div>
          <div className="flex items-center gap-1">
            <DollarSign className="h-4 w-4" />
            {formatCurrency(template.budgetEstimate.total)}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {template.suggestedServices.slice(0, 4).map((service) => (
            <Badge key={service} variant="outline" className="flex items-center gap-1">
              {serviceIcons[service]}
              {service.charAt(0) + service.slice(1).toLowerCase()}
            </Badge>
          ))}
          {template.suggestedServices.length > 4 && (
            <Badge variant="outline">
              +{template.suggestedServices.length - 4} more
            </Badge>
          )}
        </div>

        <Button className="w-full group-hover:bg-primary/90">
          View Details
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </CardContent>
    </Card>
  );
}

function TemplateDetailModal({
  template,
  onClose,
}: {
  template: EventTemplate;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-primary/10 rounded-xl">
                {eventTypeIcons[template.eventType]}
              </div>
              <div>
                <CardTitle className="text-2xl">{template.name}</CardTitle>
                <CardDescription>{template.description}</CardDescription>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              ×
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-4 bg-muted rounded-lg">
              <Users className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">
                {template.suggestedGuestRange.min}-{template.suggestedGuestRange.max}
              </p>
              <p className="text-sm text-muted-foreground">Guests</p>
            </div>
            <div className="text-center p-4 bg-muted rounded-lg">
              <DollarSign className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">
                {formatCurrency(template.budgetEstimate.total)}
              </p>
              <p className="text-sm text-muted-foreground">Est. Budget</p>
            </div>
            <div className="text-center p-4 bg-muted rounded-lg">
              <Calendar className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
              <p className="text-2xl font-bold">
                {template.timelineChecklist.length}
              </p>
              <p className="text-sm text-muted-foreground">Tasks</p>
            </div>
          </div>

          {/* Services */}
          <div>
            <h3 className="font-semibold mb-3">Suggested Services</h3>
            <div className="flex flex-wrap gap-2">
              {template.suggestedServices.map((service) => (
                <Badge key={service} className="px-3 py-1.5">
                  {serviceIcons[service]}
                  <span className="ml-1">{service.charAt(0) + service.slice(1).toLowerCase()}</span>
                </Badge>
              ))}
            </div>
          </div>

          {/* Budget Breakdown */}
          <div>
            <h3 className="font-semibold mb-3">Budget Breakdown</h3>
            <div className="space-y-2">
              {Object.entries(template.budgetEstimate)
                .filter(([key]) => key !== "total")
                .map(([service, amount]) => (
                  <div key={service} className="flex justify-between py-2 border-b">
                    <span className="capitalize">{service.replace(/_/g, " ")}</span>
                    <span className="font-medium">{formatCurrency(amount as number)}</span>
                  </div>
                ))}
              <div className="flex justify-between py-2 font-semibold">
                <span>Total Estimated</span>
                <span>{formatCurrency(template.budgetEstimate.total)}</span>
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div>
            <h3 className="font-semibold mb-3">Planning Timeline</h3>
            <div className="space-y-3">
              {template.timelineChecklist.map((item, index) => (
                <div key={index} className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">{item.weeksBefore} weeks before</p>
                    <p className="text-sm text-muted-foreground">{item.task}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Link href={(`/customer/events/create?template=${template.id}`) as any} className="flex-1">
              <Button className="w-full">
                Use This Template
              </Button>
            </Link>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function EmptySavedTemplates() {
  return (
    <div className="text-center py-12">
      <Bookmark className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
      <h3 className="text-lg font-medium">No saved templates yet</h3>
      <p className="text-muted-foreground mt-1">
        Browse templates and save your favorites for quick access
      </p>
    </div>
  );
}
