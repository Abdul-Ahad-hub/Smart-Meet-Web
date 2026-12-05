import Navigation from '@/components/Navigation';
import Hero from '@/components/Hero';
import Features from '@/components/Features';
import Footer from '@/components/Footer';

export default function Home() {
  return (
    <div className="min-h-screen bg-surface">
      <Navigation />
      <Hero />
      <Features />
      <Footer />
    </div>
  );
}
