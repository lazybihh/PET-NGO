import {
  useSettings, contactDetails, emergencyPhoneLink, orderedSocialLinks, socialPlatformIcon, socialPlatformName,
} from '../services/settingsService';

import { createElement, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  MapPin,
  Phone,
  Mail,
  Heart,
  PawPrint,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  ArrowUpRight,
} from "lucide-react";

import { imageUrl } from "../services/api";
import "./Navbar.css";

const items = [
  { label: "Home", to: "/" },
  { label: "About Us", to: "/about" },
  { label: "Animal Welfare", children: [
    ["Animal Rescue & Recovery", "/animal-rescue"],
    ["Feeding & Nutrition", "/animal-feeding"],
    ["Report an Animal", "/report-animal"],
    ["Rehome Your Pet", "/rehome-pet"],
  ] },
  { label: "Human Welfare", children: [
    ["Human Rescue", "/human-rescue"],
    ["Welfare & Support", "/human-welfare"],
    ["Report a Human in Need", "/report-human"],
    ["Request Assistance", "/request-help"],
  ] },
  { label: "Adopt", to: "/adoption" },
  { label: "Enquiries", children: [
    ["Volunteer", "/volunteer"],
    ["Report a Rescue", "/report-rescue"],
    ["Donate Supplies", "/donate-supplies"],
  ] },
  { label: "Donate", to: "/donate" },
  { label: "Contact Us", to: "/contact" },
];

export default function Navbar() {
  const { settings, status } = useSettings();
  const contact = contactDetails(settings.contact);
  const { branding, navbar, socialLinks } = settings;
  const socialItems = orderedSocialLinks(socialLinks);
  const emergencyContact = settings.emergencyContact;
  const emergencyHref = emergencyContact?.enabled ? emergencyPhoneLink(emergencyContact.phone) : '';
  const emergencyLabel = emergencyContact?.buttonLabel || 'Emergency Call';
  const [open, setOpen] = useState("");
  const [mobile, setMobile] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    // two thresholds stop the header flickering as its height changes
    const onScroll = () => setCompact(was => window.scrollY > (was ? 40 : 160));
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const brandRef = useRef(null);
  const linksRef = useRef(null);
  const toggleRef = useRef(null);
  const hoverTimer = useRef(null);

  const { pathname } = useLocation();

  const closeNavigation = () => {
    clearTimeout(hoverTimer.current);
    setOpen("");
    setMobile(false);
  };

  const openDropdown = (label) => {
    clearTimeout(hoverTimer.current);
    setOpen(label);
  };

  const closeDropdown = () => {
    clearTimeout(hoverTimer.current);

    hoverTimer.current = setTimeout(() => {
      setOpen("");
    }, 160);
  };

  const isDropdownActive = (item) => {
    return item.children?.some(
      ([, to]) =>
        pathname === to ||
        pathname.startsWith(`${to}/`)
    );
  };

  useEffect(() => {
    clearTimeout(hoverTimer.current);
    setOpen("");
    setMobile(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(event) {
      const insideBrand = brandRef.current?.contains(
        event.target
      );

      const insideLinks = linksRef.current?.contains(
        event.target
      );

      if (!insideBrand && !insideLinks) {
        clearTimeout(hoverTimer.current);
        setOpen("");
        setMobile(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        clearTimeout(hoverTimer.current);
        setOpen("");
        setMobile(false);

        if (
          window.matchMedia("(max-width: 1100px)").matches
        ) {
          toggleRef.current?.focus();
        }
      }
    }

    const desktopMedia = window.matchMedia(
      "(min-width: 1101px)"
    );

    function handleResize() {
      clearTimeout(hoverTimer.current);
      setOpen("");
      setMobile(false);
    }

    document.addEventListener(
      "pointerdown",
      handleOutside
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    desktopMedia.addEventListener(
      "change",
      handleResize
    );

    return () => {
      clearTimeout(hoverTimer.current);

      document.removeEventListener(
        "pointerdown",
        handleOutside
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );

      desktopMedia.removeEventListener(
        "change",
        handleResize
      );
    };
  }, []);

  return (
    <>
      {/* =====================================
          TOP CONTACT BAR
      ===================================== */}

      {status === "offline" && <p className="nav-settings-status" role="status">Current contact details could not be refreshed.</p>}
      <div className="nav-top">
        <div className="nav-top-inner">
          <span className="nav-location">
            <MapPin size={16} />
            {contact.fullLocation}
          </span>

          <div className="nav-top-links">
            <a href={contact.phoneLink}>
              <Phone size={16} />
              {contact.phone}
            </a>

            <a
              className="nav-email"
              href={contact.emailLink}
            >
              <Mail size={17} />
              {contact.email}
            </a>

            {socialItems.length > 0 && (
              <div className="nav-social-links">
                {socialItems.map(link => {
                  const Icon = socialPlatformIcon(link.platform);
                  return (
                    <a
                      key={`${link.order}-${link.platform}-${link.url}`}
                      className="nav-social"
                      href={link.url}
                      aria-label={`${branding.name} on ${socialPlatformName(link)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {createElement(Icon, { size: 18 })}
                    </a>
                  );
                })}
              </div>
            )}

            {emergencyHref && <a
              className="nav-emergency-call"
              href={emergencyHref}
              aria-label={`${emergencyLabel}. ${emergencyContact.supportingText}`}
              title={emergencyContact.supportingText}
            >
              <Phone size={16} aria-hidden="true" />
              <span>{emergencyLabel}</span>
            </a>}
          </div>
        </div>
      </div>

      {/* =====================================
          STICKY BRANDING HEADER
      ===================================== */}

      <header
        className={compact ? "nav-header nav-compact" : "nav-header"}
        ref={brandRef}
      >
        <div className="nav-brand-row">
          {/* Brand Identity */}

          <Link
            to="/"
            className="nav-brand"
            onClick={closeNavigation}
          >
            <img
              src={imageUrl(branding.logo) || "/images/branding/logo.webp"}
              alt={branding.logoAlt}
            />

            <span className="nav-brand-text">
              <strong>
                {branding.name === "Kind Pet Soul" ? <>Kind Pet <em>Soul</em></> : branding.name}
              </strong>

              <small>
                {branding.tagline}
              </small>
            </span>
          </Link>

          {/* Desktop Mission Statement */}

          <div className="nav-mission">
            <div className="nav-mission-label">
              <span />
              {navbar.missionLabel}
              <span />
            </div>

            <strong>
              {navbar.missionLineOne}
              <br />
              {navbar.missionLineTwo}
            </strong>
          </div>

          {/* Desktop Action Buttons */}

          <div className="nav-actions">
            <Link
              className="nav-rescue"
              to="/report-rescue"
              onClick={closeNavigation}
            >
              <span className="nav-rescue-icon">
                <PawPrint size={23} />
              </span>

              <span className="nav-action-text">
                <small>HELP A LIFE</small>
                <strong>Report a Rescue</strong>
              </span>

              <ArrowUpRight
                className="nav-action-arrow"
                size={18}
              />
            </Link>

            <Link
              className="nav-donate"
              to="/donate"
              onClick={closeNavigation}
            >
              <span className="nav-donate-icon">
                <Heart size={23} />
              </span>

              <span className="nav-action-text">
                <small>MAKE A DIFFERENCE</small>
                <strong>Donate Now</strong>
              </span>

              <ArrowUpRight
                className="nav-action-arrow"
                size={18}
              />
            </Link>
          </div>

          {/* Mobile Menu Toggle */}

          <button
            ref={toggleRef}
            className={`nav-toggle ${
              mobile ? "nav-toggle-active" : ""
            }`}
            type="button"
            aria-label={
              mobile
                ? "Close navigation"
                : "Open navigation"
            }
            aria-expanded={mobile}
            aria-controls="nav-mobile-panel"
            onClick={() => {
              setMobile((previous) => !previous);
              setOpen("");
            }}
          >
            <span className="nav-toggle-icon">
              {mobile ? (
                <X size={27} />
              ) : (
                <Menu size={27} />
              )}
            </span>
          </button>
        </div>

        {/* =====================================
            MOBILE NAVIGATION PANEL
        ===================================== */}

        <nav
          id="nav-mobile-panel"
          className={`nav-mobile-panel ${
            mobile ? "nav-mobile-panel-open" : ""
          }`}
          aria-label="Mobile navigation"
          inert={!mobile}
        >
          <div className="nav-mobile-panel-inner">
            <div className="nav-mobile-heading">
              <span>EXPLORE KIND PET SOUL</span>
              <strong>Navigation</strong>
            </div>

            {items.map((item) => {
              const dropdownId = `mobile-nav-${item.label
                .toLowerCase()
                .replaceAll(" ", "-")}`;

              return (
                <div
                  className="nav-mobile-item"
                  key={item.label}
                >
                  {item.children ? (
                    <>
                      <button
                        type="button"
                        className={`nav-mobile-link ${
                          isDropdownActive(item)
                            ? "nav-mobile-current"
                            : ""
                        } ${
                          open === item.label
                            ? "nav-mobile-link-open"
                            : ""
                        }`}
                        aria-expanded={
                          open === item.label
                        }
                        aria-controls={dropdownId}
                        onClick={() =>
                          setOpen(
                            open === item.label
                              ? ""
                              : item.label
                          )
                        }
                      >
                        <span>{item.label}</span>

                        <span className="nav-mobile-chevron">
                          <ChevronDown
                            size={19}
                            className={
                              open === item.label
                                ? "nav-chevron-open"
                                : ""
                            }
                          />
                        </span>
                      </button>

                      <div
                        id={dropdownId}
                        className={`nav-mobile-dropdown ${
                          open === item.label
                            ? "nav-mobile-dropdown-open"
                            : ""
                        }`}
                        inert={open !== item.label}
                      >
                        <div className="nav-mobile-dropdown-inner">
                          {item.children.map(
                            ([label, to]) => (
                              <NavLink
                                key={to}
                                to={to}
                                onClick={closeNavigation}
                              >
                                <span>{label}</span>

                                <ArrowUpRight size={17} />
                              </NavLink>
                            )
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <NavLink
                      end={item.to === "/"}
                      to={item.to}
                      className={({ isActive }) =>
                        `nav-mobile-link ${
                          isActive
                            ? "nav-mobile-current"
                            : ""
                        }`
                      }
                      onClick={closeNavigation}
                    >
                      <span>{item.label}</span>

                      <ChevronRight size={18} />
                    </NavLink>
                  )}
                </div>
              );
            })}

            {/* Mobile Menu Contact Information */}

            <div className="nav-mobile-contact">
              <span className="nav-mobile-contact-label">
                GET IN TOUCH
              </span>

              {emergencyHref && <div className="nav-mobile-emergency">
                <a href={emergencyHref}>
                  <Phone size={17} />
                  {emergencyLabel}
                </a>
                <span>{emergencyContact.supportingText}</span>
              </div>}

              <a href={contact.phoneLink}>
                <Phone size={17} />
                {contact.phone}
              </a>

              <a href={contact.emailLink}>
                <Mail size={17} />
                {contact.email}
              </a>

              <span className="nav-mobile-address">
                <MapPin size={17} />
                {contact.fullLocation}
              </span>
            </div>
          </div>
        </nav>
      </header>

      {/* =====================================
          DEDICATED MOBILE ACTION ROW
      ===================================== */}

      <div className="nav-mobile-actions">
        <Link
          to="/report-rescue"
          className="nav-mobile-rescue"
          onClick={closeNavigation}
        >
          <span className="nav-mobile-rescue-icon">
            <PawPrint size={21} />
          </span>

          <span className="nav-mobile-action-text">
            <small>HELP A LIFE</small>
            <strong>Report a Rescue</strong>
          </span>

          <ArrowUpRight
            className="nav-mobile-action-arrow"
            size={16}
          />
        </Link>

        <Link
          to="/donate"
          className="nav-mobile-donate"
          onClick={closeNavigation}
        >
          <span className="nav-mobile-donate-icon">
            <Heart size={21} />
          </span>

          <span className="nav-mobile-action-text">
            <small>SUPPORT OUR WORK</small>
            <strong>Donate Now</strong>
          </span>

          <ArrowUpRight
            className="nav-mobile-action-arrow"
            size={16}
          />
        </Link>
      </div>

      {/* =====================================
          DESKTOP NAVIGATION ROW
      ===================================== */}

      <div
        className="nav-navigation"
        ref={linksRef}
      >
        <nav
          id="nav-links"
          className="nav-links"
          aria-label="Main navigation"
        >
          {items.map((item) => {
            const dropdownId = `nav-${item.label
              .toLowerCase()
              .replaceAll(" ", "-")}`;

            return (
              <div
                className="nav-item"
                key={item.label}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") {
                    if (item.children) {
                      openDropdown(item.label);
                    } else {
                      clearTimeout(
                        hoverTimer.current
                      );

                      setOpen("");
                    }
                  }
                }}
                onPointerLeave={(event) => {
                  if (
                    event.pointerType === "mouse" &&
                    item.children
                  ) {
                    closeDropdown();
                  }
                }}
                onBlur={(event) => {
                  if (
                    !event.currentTarget.contains(
                      event.relatedTarget
                    )
                  ) {
                    setOpen("");
                  }
                }}
              >
                {item.children ? (
                  <>
                    <button
                      type="button"
                      className={`nav-link ${
                        isDropdownActive(item)
                          ? "nav-current"
                          : ""
                      } ${
                        open === item.label
                          ? "nav-link-open"
                          : ""
                      }`}
                      aria-expanded={
                        open === item.label
                      }
                      aria-controls={dropdownId}
                      onClick={(event) => {
                        clearTimeout(
                          hoverTimer.current
                        );

                        if (
                          event.detail > 0 &&
                          window.matchMedia(
                            "(hover: hover) and (pointer: fine)"
                          ).matches
                        ) {
                          setOpen(item.label);
                        } else {
                          setOpen(
                            open === item.label
                              ? ""
                              : item.label
                          );
                        }
                      }}
                    >
                      {item.label}
                      <ChevronDown size={17} />
                    </button>

                    <div
                      id={dropdownId}
                      className={`nav-dropdown ${
                        open === item.label
                          ? "nav-dropdown-open"
                          : ""
                      }`}
                      inert={open !== item.label}
                    >
                      <div className="nav-dropdown-heading">
                        <span>EXPLORE</span>
                        <strong>{item.label}</strong>
                      </div>

                      <div className="nav-dropdown-links">
                        {item.children.map(
                          ([label, to]) => (
                            <NavLink
                              key={to}
                              to={to}
                              onClick={closeNavigation}
                            >
                              <span>{label}</span>
                              <ArrowUpRight size={17} />
                            </NavLink>
                          )
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <NavLink
                    end={item.to === "/"}
                    to={item.to}
                    className={({ isActive }) =>
                      `nav-link ${
                        isActive ? "nav-current" : ""
                      }`
                    }
                    onClick={closeNavigation}
                  >
                    {item.label}
                  </NavLink>
                )}
              </div>
            );
          })}
        </nav>
      </div>
    </>
  );
}
