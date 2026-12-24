import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FloatingContact from "./components/FloatingContact";
import Home from "./pages/Home";
import About from "./pages/About";
import AnimalRescue from "./pages/AnimalRescue";
import HumanRescue from "./pages/HumanRescue";
import AnimalFeeding from "./pages/AnimalFeeding";
import HumanWelfare from "./pages/HumanWelfare";
import Adoption from "./pages/Adoption";
import AnimalDetails from "./pages/AnimalDetails";
import Volunteer from "./pages/Volunteer";
import RehomePet from "./pages/RehomePet";
import AdminRehomePet from "./pages/admin/RehomePet";
import RehomingRequests from "./pages/admin/RehomingRequests";
import ReportAnimal from "./pages/ReportAnimal";
import RequestHelp from "./pages/RequestHelp";
import DonateSupplies from "./pages/DonateSupplies";
import Activities from "./pages/Activities";
import ActivityDetails from "./pages/ActivityDetails";
import Stories from "./pages/Stories";
import StoryDetails from "./pages/StoryDetails";
import Gallery from "./pages/Gallery";
import Donate from "./pages/Donate";
import DonationResult from "./pages/DonationResult";
import Contact from "./pages/Contact";
import Transparency from "./pages/Transparency";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import {
  PanelsTopLeft, HeartHandshake, PawPrint, FileText,
  Images, HandCoins, Inbox, Settings
} from "lucide-react";
import AdminLayout from "./pages/admin/AdminLayout";
import Dashboard from "./pages/admin/Dashboard";
import Login from "./pages/admin/Login";
import AdminHome from "./pages/admin/Home";
import AdminAbout from "./pages/admin/About";
import SiteSettings from "./pages/admin/SiteSettings";
import AdminHumanWelfare from "./pages/admin/HumanWelfare";
import AdminAnimalFeeding from "./pages/admin/AnimalFeeding";
import AdminAnimalRescue from "./pages/admin/AnimalRescue";
import AdminHumanRescue from "./pages/admin/HumanRescue";
import AdminAdoption from "./pages/admin/Adoption";
import AdoptionApplications from "./pages/admin/AdoptionApplications";
import AdminActivities from "./pages/admin/Activities";
import AdminStories from "./pages/admin/Stories";
import AdminGallery from "./pages/admin/Gallery";
import AdminContactPage from "./pages/admin/Contact";
import ContactEnquiries from "./pages/admin/ContactEnquiries";
import AdminTransparency from "./pages/admin/Transparency";
import AdminPrivacyPolicy from "./pages/admin/PrivacyPolicy";
import AdminTerms from "./pages/admin/Terms";
import AdminVolunteer from "./pages/admin/Volunteer";
import AdminReportAnimal from "./pages/admin/ReportAnimal";
import AdminReportHuman from "./pages/admin/ReportHuman";
import AdminRequestHelp from "./pages/admin/RequestHelp";
import AdminDonateSupplies from "./pages/admin/DonateSupplies";
import AdminDonationPage from "./pages/admin/DonationPage";
import ManageDonations from "./pages/admin/ManageDonations";
import VolunteerApplications from "./pages/admin/VolunteerApplications";
import AnimalReports from "./pages/admin/AnimalReports";
import HumanRescueReports from "./pages/admin/HumanRescueReports";
import AssistanceRequests from "./pages/admin/AssistanceRequests";
import SupplyContributions from "./pages/admin/SupplyContributions";
import Administrators from "./pages/admin/Administrators";
import { SettingsProvider, useSettings, usePageMetadata } from "./services/settingsService";
import "./App.css";




// Register a module here by adding its Component to the corresponding child.
// A destination without a Component remains inactive and is not registered as a route.
const adminGroups = [
  {
    title: 'Website',
    Icon: PanelsTopLeft,
    children: [
      { title: 'Home', path: '/admin/home', Component: AdminHome },
      { title: 'About Us', path: '/admin/about', Component: AdminAbout }
    ]
  },
  {
    title: 'Our Work',
    Icon: HeartHandshake,
    children: [
      { title: 'Animal Rescue & Recovery', subsection: 'Animal Welfare', path: '/admin/animal-rescue', Component: AdminAnimalRescue },
      { title: 'Feeding & Nutrition', subsection: 'Animal Welfare', path: '/admin/animal-feeding', Component: AdminAnimalFeeding },
      { title: 'Human Welfare', subsection: 'Human Welfare', path: '/admin/human-welfare', Component: AdminHumanWelfare },
      { title: 'Human Rescue', subsection: 'Human Welfare', path: '/admin/human-rescue', Component: AdminHumanRescue }
    ]
  },
  {
    title: 'Adoption',
    Icon: PawPrint,
    children: [
      { title: 'Animal Profiles', path: '/admin/adoption', Component: AdminAdoption }
    ]
  },
  {
    title: 'Media',
    Icon: Images,
    children: [
      { title: 'Activities', path: '/admin/activities', Component: AdminActivities },
      { title: 'Success Stories', path: '/admin/stories', Component: AdminStories },
      { title: 'Gallery', path: '/admin/gallery', Component: AdminGallery }
    ]
  },
  {
    title: 'Donations',
    Icon: HandCoins,
    children: [
      { title: 'Manage Donations', path: '/admin/donations', Component: ManageDonations },
      { title: 'Donation Page', path: '/admin/donation', Component: AdminDonationPage }
    ]
  },
  {
    title: 'Enquiry Pages',
    Icon: FileText,
    children: [
      { title: 'Contact Page', path: '/admin/contact-page', Component: AdminContactPage },
      { title: 'Rehome Your Pet', path: '/admin/rehome-pet', Component: AdminRehomePet },
      { title: 'Volunteer', path: '/admin/volunteer', Component: AdminVolunteer },
      { title: 'Report an Animal', path: '/admin/report-animal', Component: AdminReportAnimal },
      { title: 'Report Human Rescue', path: '/admin/report-human', Component: AdminReportHuman },
      { title: 'Request Help', path: '/admin/request-help', Component: AdminRequestHelp },
      { title: 'Donate Supplies', path: '/admin/donate-supplies', Component: AdminDonateSupplies }
    ]
  },
  {
    title: 'Enquiries',
    Icon: Inbox,
    children: [
      { title: 'Contact Enquiries', path: '/admin/contact', Component: ContactEnquiries },
      { title: 'Adoption Applications', path: '/admin/adoption/applications', Component: AdoptionApplications },
      { title: 'Volunteer Applications', path: '/admin/volunteer-applications', Component: VolunteerApplications },
      { title: 'Animal Reports', path: '/admin/animal-reports', Component: AnimalReports },
      { title: 'Rehoming Requests', path: '/admin/rehoming-requests', Component: RehomingRequests },
      { title: 'Human Rescue Reports', path: '/admin/human-rescue-reports', Component: HumanRescueReports },
      { title: 'Assistance Requests', path: '/admin/assistance-requests', Component: AssistanceRequests },
      { title: 'Supply Contributions', path: '/admin/supply-contributions', Component: SupplyContributions }
    ]
  },
  {
    title: 'Settings',
    Icon: Settings,
    children: [
      { title: 'Site Settings', path: '/admin/settings', Component: SiteSettings },
      { title: 'Transparency', path: '/admin/transparency', Component: AdminTransparency },
      { title: 'Privacy Policy', path: '/admin/privacy-policy', Component: AdminPrivacyPolicy },
      { title: 'Terms & Conditions', path: '/admin/terms', Component: AdminTerms },
      { title: 'Administrators', path: '/admin/administrators', Component: Administrators }
    ]
  },
];


function AppLayout() {
  const { pathname } = useLocation();
  const { settings } = useSettings();
  usePageMetadata(/^\/(adoption|activities|stories)(?:\/|$)/i.test(pathname) || ['', '/about', '/animal-rescue', '/animal-feeding', '/human-welfare', '/human-rescue'].includes(pathname.replace(/\/$/, '').toLowerCase()) ? null : settings.metadata);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className="app-shell">
      <a className="app-skip" href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/animal-rescue" element={<AnimalRescue />} />
          <Route path="/human-rescue" element={<HumanRescue />} />
          <Route path="/animal-feeding" element={<AnimalFeeding />} />
          <Route path="/human-welfare" element={<HumanWelfare />} />
          <Route path="/adoption" element={<Adoption />} />
          <Route path="/adoption/:slug" element={<AnimalDetails />} />
          <Route path="/volunteer" element={<Volunteer />} />
          <Route path="/rehome-pet" element={<RehomePet />} />
          <Route path="/report-animal" element={<ReportAnimal key="animal" />} />
          <Route path="/report-human" element={<ReportAnimal key="human" human />} />
          <Route path="/report-rescue" element={<ReportAnimal key="animal" />} />
          <Route path="/request-help" element={<RequestHelp />} />
          <Route path="/donate-supplies" element={<DonateSupplies />} />
          <Route path="/activities" element={<Activities />} />
          <Route path="/activities/:slug" element={<ActivityDetails />} />
          <Route path="/stories" element={<Stories />} />
          <Route path="/stories/:slug" element={<StoryDetails />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/donate" element={<Donate />} />
          <Route path="/donation/result" element={<DonationResult />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/transparency" element={<Transparency />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route
            path="*"
            element={<section className="app-not-found">
              <h1>Page not found</h1>
              <a href="/">Return home</a>
            </section>}
          />
        </Routes>
      </main>
      <Footer />
      <FloatingContact />
    </div>
  );
}

function AdminIndexGuard() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!/^\/admin(?:\/|$)/i.test(pathname)) return;
    let robots = document.querySelector('meta[name="robots"]');
    const previous = robots?.getAttribute('content');
    const created = !robots;
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
    return () => {
      if (created) robots.remove();
      else if (previous == null) robots.removeAttribute('content');
      else robots.content = previous;
    };
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
      <AdminIndexGuard />
      <Routes>
        <Route path="/admin">
          <Route path="login" element={<Login />} />
          <Route element={<AdminLayout groups={adminGroups} />}>
            <Route index element={<Dashboard />} />
            {adminGroups
              .flatMap(group => group.children)
              .filter(item => item.Component)
              .map(({ path, Component }) => (
                <Route
                  key={path}
                  path={path.slice('/admin/'.length)}
                  element={<Component />}
                />
              ))}
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route path="*" element={<AppLayout />} />
      </Routes>
    </BrowserRouter>
    </SettingsProvider>
  );
}
