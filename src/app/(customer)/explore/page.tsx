import { listVendors } from "@/services/vendors";
import { ExploreClient } from "./explore-client";

export const metadata = {
  title: "Explore Vendors",
  description: "Find and book the best vendors for your event.",
};

export default async function ExplorePage() {
  // Fetch data on the server
  const vendors = await listVendors();

  return <ExploreClient initialVendors={vendors} />;
}
