import { Button } from "@/components/ui/button";
import { ArrowRight, Play } from "lucide-react";

export function LandingDemo() {
    return (
        <section className="py-20 px-6 lg:px-8 bg-gray-50/50">
        <div className="mx-auto max-w-6xl">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl mb-4 text-gray-900">
              See SynergySign in Action
            </h2>
            <p className="text-lg text-gray-600">
              Watch how easy it is to sign documents in under 30 seconds
            </p>
          </div>

          <div className="relative aspect-video rounded-2xl overflow-hidden bg-gradient-to-br from-blue-600 to-blue-700 shadow-2xl">
            <div className="absolute inset-0 flex items-center justify-center">
              <Button
                size="lg"
                className="bg-white text-blue-600 hover:bg-gray-100 rounded-full w-20 h-20 p-0 shadow-xl"
              >
                <Play className="w-10 h-10 ml-1" />
              </Button>
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
            <div className="absolute bottom-6 left-6 text-white">
              <p className="text-sm opacity-90">Quick Demo</p>
              <p className="text-lg">Complete signing in 30 seconds</p>
            </div>
          </div>

          <div className="text-center mt-12">
            <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-white px-8">
              Start Signing Like a Pro
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <p className="text-sm text-gray-500 mt-3">
              30 seconds to complete signing. That's faster than your last coffee break.
            </p>
          </div>
        </div>
      </section>
    );
}