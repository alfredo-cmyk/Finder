import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import SignInForm from "./SignInForm";

export default async function SignInPage() {
  const session = await getServerSession(authOptions);
  if (session) redirect("/dashboard");

  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-50 to-gray-100 p-4">
      <div className="w-full max-w-sm">
        {/* Logo / branding */}
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">📡</div>
          <h1 className="text-3xl font-bold text-gray-900">Finder</h1>
          <p className="text-gray-500 mt-2">Find your Bluetooth devices — fast</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-lg p-8">
          <div className="space-y-4 mb-6">
            <Feature icon="📶" text="Scan for nearby BLE devices in real time" />
            <Feature icon="🧭" text="Navigate the last few meters with signal compass" />
            <Feature icon="🏷️" text="Identify iPhones, AirTags, Android phones & more" />
            <Feature icon="★" text="Save favorites with custom names" />
            <Feature icon="🧠" text="Learns from your finds to improve accuracy" />
          </div>

          <SignInForm />
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          By signing in you agree to our{" "}
          <a href="/privacy" className="underline hover:text-gray-600">Privacy Policy</a>
          {" "}and{" "}
          <a href="/terms" className="underline hover:text-gray-600">Terms of Service</a>
        </p>
      </div>
    </main>
  );
}

function Feature({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xl shrink-0">{icon}</span>
      <p className="text-sm text-gray-600">{text}</p>
    </div>
  );
}
