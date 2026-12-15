import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import About from "./pages/About";
import AnimalRescue from "./pages/AnimalRescue";
import AnimalFeeding from "./pages/AnimalFeeding";
import HumanWelfare from "./pages/HumanWelfare";
import Adoption from "./pages/Adoption";
import AnimalDetails from "./pages/AnimalDetails";
import Volunteer from "./pages/Volunteer";
import ReportAnimal from "./pages/ReportAnimal";
import RequestHelp from "./pages/RequestHelp";
import DonateSupplies from "./pages/DonateSupplies";
import Activities from "./pages/Activities";
import ActivityDetails from "./pages/ActivityDetails";
import Stories from "./pages/Stories";
import StoryDetails from "./pages/StoryDetails";
import Gallery from "./pages/Gallery";
import Donate from "./pages/Donate";
import Contact from "./pages/Contact";
import Transparency from "./pages/Transparency";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import "./App.css";

function AppLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="app-shell">
      <a className="app-skip" href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/animal-rescue" element={<AnimalRescue />} />
          <Route path="/animal-feeding" element={<AnimalFeeding />} />
          <Route path="/human-welfare" element={<HumanWelfare />} />
          <Route path="/adoption" element={<Adoption />} />
          <Route path="/adoption/:slug" element={<AnimalDetails />} />
          <Route path="/volunteer" element={<Volunteer />} />
          <Route path="/report-animal" element={<ReportAnimal />} />
          <Route path="/request-help" element={<RequestHelp />} />
          <Route path="/donate-supplies" element={<DonateSupplies />} />
          <Route path="/activities" element={<Activities />} />
          <Route path="/activities/:slug" element={<ActivityDetails />} />
          <Route path="/stories" element={<Stories />} />
          <Route path="/stories/:slug" element={<StoryDetails />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/donate" element={<Donate />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/transparency" element={<Transparency />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="*" element={<section className="app-not-found"><h1>Page not found</h1><a href="/">Return home</a></section>} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return <BrowserRouter><AppLayout /></BrowserRouter>;
}
