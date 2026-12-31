import React from "react";
import { IoLogoWhatsapp, IoLogoInstagram, IoLogoTiktok } from "react-icons/io5";
import useAnalyticsStore from "../../store/analyticsStore";

/**
 * Reusable floating social media links component for all booking pages.
 * Reads from providerInfo.socialMedia and renders enabled links.
 */
const SocialMediaLinks = ({ socialMedia }) => {
  if (!socialMedia?.enabled) return null;

  const links = [
    {
      key: "whatsapp",
      data: socialMedia.whatsapp,
      icon: <IoLogoWhatsapp size={26} />,
      getHref: (val) => {
        const digits = String(val || "").replace(/\D/g, '');
        const last9 = digits.slice(-9);
        const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
        const prefix = country === 'MA' ? '212' : '966';
        return `https://wa.me/${prefix}${last9}`;
      },
      className: "bg-green-500 shadow-green-500/30",
      label: "WhatsApp",
    },
    {
      key: "instagram",
      data: socialMedia.instagram,
      icon: <IoLogoInstagram size={26} />,
      getHref: (val) => val.startsWith('http') ? val : `https://instagram.com/${val}`,
      className: "bg-gradient-to-tr from-amber-500 via-pink-500 to-fuchsia-600 shadow-pink-500/30",
      label: "Instagram",
    },
    {
      key: "tiktok",
      data: socialMedia.tiktok,
      icon: <IoLogoTiktok size={26} />,
      getHref: (val) => val.startsWith('http') ? val : `https://tiktok.com/@${val.replace('@', '')}`,
      className: "bg-slate-900 shadow-slate-900/30",
      label: "TikTok",
    },
  ];

  const activeLinks = links.filter((l) => l.data?.enabled && l.data?.value);

  if (activeLinks.length === 0) return null;

  return (
    <div className="fixed bottom-20 start-4 z-[100] flex flex-col gap-2 md:hidden animate-in slide-in-from-bottom-10 fade-in duration-500">
      {activeLinks.map((link) => (
        <a
          key={link.key}
          href={link.getHref(link.data.value)}
          target="_blank"
          rel="noopener noreferrer"
          className={`w-12 h-12 md:w-14 md:h-14 ${link.className} text-white rounded-full flex items-center justify-center shadow-lg hover:-translate-y-1 hover:scale-110 transition-transform`}
          aria-label={link.label}
        >
          {link.icon}
        </a>
      ))}
    </div>
  );
};

export default SocialMediaLinks;
