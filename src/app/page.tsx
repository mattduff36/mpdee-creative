import Script from 'next/script';
import Layout from '@/components/Layout';
import type { Metadata } from 'next';
import Link from 'next/link';
import Contact from '@/components/Contact';

export const metadata: Metadata = {
  title: 'MPDEE Creative | Free video studio and audio production',
  description:
    'Turn an idea or your own video into a captioned social clip. Edit and export in your browser with MPDEE Studio, or explore our audio production services.',
  alternates: { canonical: 'https://mpdee-creative.co.uk/' },
  openGraph: {
    title: 'MPDEE Creative | Free video studio and audio production',
    description:
      'Turn an idea or your own video into a captioned social clip. Edit and export in your browser with MPDEE Studio, or explore our audio production services.',
    type: 'website',
    url: 'https://mpdee-creative.co.uk',
    siteName: 'MPDEE Creative',
    locale: 'en_GB',
  },
};

const CLIENT_MAIL =
  'mailto:creative@mpdee.co.uk?subject=Client%20file%20or%20access%20request';

const services = [
  {
    number: '01',
    title: 'Radio Commercial Production',
    description:
      'Radio commercials taken through scriptwriting, voice talent, sound and full production.',
    tags: ['Scriptwriting', 'Voice talent', 'Sound', 'Full production'],
  },
  {
    number: '02',
    title: 'Audio Imaging',
    description:
      'Station imaging: IDs, jingles, sweepers and promos.',
    tags: ['IDs', 'Jingles', 'Sweepers', 'Promos'],
  },
  {
    number: '03',
    title: 'Event Recording',
    description:
      'Live recording, multitrack capture, post-production and delivery.',
    tags: ['Live', 'Multitrack', 'Post', 'Delivery'],
  },
];

function Arrow({ diagonal = true }: { diagonal?: boolean }) {
  return (
    <svg
      className="arrow-icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d={diagonal ? 'M5 19 19 5M5 5h14v14' : 'M4 12h16m-7-7 7 7-7 7'}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SectionLabel({ number, children }: { number: string; children: string }) {
  return (
    <div className="section-label">
      <span className="section-number">{number}</span>
      {children}
    </div>
  );
}

export default function Home() {
  return (
    <>
        {/* Cross-Domain Google Analytics */}
        <Script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-FNQX2LJQQE"
          strategy="afterInteractive"
        />
        <Script id="google-analytics-cross-domain" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-FNQX2LJQQE', {
              linker: {
                domains: ['mpdee.co.uk', 'creative.mpdee.co.uk', 'development.mpdee.co.uk', 'support.mpdee.co.uk']
              },
              custom_map: {
                'custom_parameter_1': 'service_conversion'
              }
            });
            
            // Track conversions
            function trackConversion(action) {
              gtag('event', 'conversion', {
                'send_to': 'G-FNQX2LJQQE/' + action,
                'service_type': 'creative',
                'source_site': 'specialized'
              });
            }
            
            // Track hub referrals
            function trackHubReferral() {
              gtag('event', 'hub_referral', {
                'service_type': 'creative',
                'destination': 'hub'
              });
            }
            
            window.trackConversion = trackConversion;
            window.trackHubReferral = trackHubReferral;
          `}
        </Script>
        
    <Layout>
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow"><span className="status-dot" /> MPDEE Studio · Free beta</div>
          <h1 id="hero-title">One idea.<br/>Three shapes.<br/><span style={{color:'#255adb'}}>Your video.</span></h1>
          <p className="hero-description">Start with a few lines or bring your own clip. Trim it, add captions and make a version for each feed, right in your browser.</p>
          <div className="hero-actions"><Link className="button button-dark" href="/create/first">Make your first video <Arrow /></Link><a className="text-link" href="/create/business">Create a brand video</a><Link className="text-link" href="/create">Full editor &amp; uploads</Link><Link className="text-link" href="/excel">Free Excel lessons</Link></div>
          <p className="hero-note">Free to edit and export · No account needed · No commission</p>
        </div>
        <div className="cutArt" aria-hidden="true">
          <div className="cutHead">MPDEE <strong>Studio</strong><span>9 : 16</span></div>
          <div className="cutPoster"><small>FIELD NOTES　 /　 01</small><div className="cutSun" /><div className="cutHill" /><b>Chase the<br/>last light.</b><span>Film at golden hour</span></div>
          <div className="cutTrack"><span>▶　00:06</span><i/><small>00:12</small></div>
        </div>
      </section>
      <section className="container cutSteps" id="creator-guide" aria-label="How the video editor works">
        <div><small>01 / START</small><h2>Write the hook</h2><p>Plan a three-scene story or choose an MP4 or WebM that you own. Editing happens on your device.</p></div>
        <div><small>02 / EDIT</small><h2>Find the frame</h2><p>Try vertical, square or landscape. Adjust the trim and edit the words viewers see with the sound off.</p></div>
        <div><small>03 / EXPORT</small><h2>Take it to your feed</h2><p>Download a video, cover and captions. Publish from your own social apps. Save online with a passkey and send short MP4 drafts to Buffer. You decide when to publish.</p></div>
      </section>

      <section
        id="services"
        className="capabilities-section"
        aria-labelledby="services-heading"
      >
        <div className="container">
          <SectionLabel number="01">Services</SectionLabel>
          <div className="section-heading">
            <h2 id="services-heading">
              Three ways
              <br />
              <span className="muted-light">to make the sound.</span>
            </h2>
            <p>
              Radio commercials, station imaging, and recording for live
              events. Choose the job you need, then send a brief.
            </p>
          </div>
          <div className="capability-list">
            {services.map(service => (
              <Link className="capability-row" href="/#contact" key={service.number}>
                <span className="capability-number">{service.number}</span>
                <div>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <div className="tag-list">
                    {service.tags.map(tag => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
                <span className="capability-arrow">
                  <Arrow />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section
        id="process"
        className="section container process-section"
        aria-labelledby="process-heading"
      >
        <SectionLabel number="02">Process</SectionLabel>
        <div className="section-heading">
          <h2 id="process-heading">
            Brief, production,
            <br />
            <span className="muted">then the files.</span>
          </h2>
          <p>A short path from the job you describe to the audio you receive.</p>
        </div>
        <ol className="process-grid">
          <li>
            <span>01</span>
            <h3>Brief</h3>
            <p>
              Send the commercial, imaging or event you need recorded, and any
              script or reference you already have.
            </p>
          </li>
          <li>
            <span>02</span>
            <h3>Production</h3>
            <p>
              Scriptwriting, voice, sound and mix for commercials and imaging.
              Live capture, multitrack and post for events.
            </p>
          </li>
          <li>
            <span>03</span>
            <h3>Delivery</h3>
            <p>Finished audio, sent to you. Ask by email if you need the files again.</p>
          </li>
        </ol>
      </section>

      <section id="clients" className="section container" aria-labelledby="clients-heading">
        <span id="client-login" />
        <SectionLabel number="03">Clients</SectionLabel>
        <div className="section-heading">
          <h2 id="clients-heading">
            Already working
            <br />
            <span className="muted">together?</span>
          </h2>
        </div>
        <div className="clients-panel">
          <div>
            <p>Email creative@mpdee.co.uk for project files.</p>
            <a className="button button-dark" href={CLIENT_MAIL}>
              Email for project files <Arrow />
            </a>
          </div>
          <div className="clients-aside">
            <span className="eyebrow">Looking for your audio?</span>
            <p>Include the project name and the files you need.</p>
          </div>
        </div>
      </section>

      <section id="contact" className="contact-cta" aria-labelledby="contact-heading">
        <div className="container cta-inner">
          <div className="contact-copy">
            <span className="eyebrow">Contact</span>
            <h2 id="contact-heading">
              Send the brief
              <br />
              <span>for new work.</span>
            </h2>
            <p>
              Radio commercials, station imaging or an event to record. Tell us
              what you need and we will reply by email.
            </p>
          </div>
          <Contact />
        </div>
      </section>
    </Layout>
    </>
  );
}
