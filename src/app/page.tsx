import { Suspense } from "react";
import { Screen } from "@/components/Shell";
import { Home } from "@/components/HomeView";

export const metadata = { title: "Home" };

export default function HomePage() {
  return (
    <Suspense fallback={<Screen active="/"><p>Loading…</p></Screen>}>
      <Home />
    </Suspense>
  );
}
