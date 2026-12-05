import { Video, Mail, MapPin, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#00382F] text-white py-16 px-4 sm:px-6 lg:px-8 border-t border-[#146B5C]">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-4 gap-10">
          <div className="md:col-span-2">
            <div className="flex items-center space-x-2.5 mb-5">
              <div className="w-9 h-9 bg-[#00A651] rounded-xl flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">
                Smart<span className="text-[#00EB79]">Meet</span>
              </span>
            </div>
            <p className="text-[#B8CFC9] mb-6 max-w-md leading-relaxed text-sm">
              Intelligent video conferencing with live gaze &amp; posture analytics, automated attendance tracking, and comprehensive post-meeting engagement reports.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-5 text-white">
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="#howwork" className="text-[#B8CFC9] hover:text-[#00EB79] transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#features" className="text-[#B8CFC9] hover:text-[#00EB79] transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="/auth" className="text-[#B8CFC9] hover:text-[#00EB79] transition-colors">
                  Sign In
                </a>
              </li>
              <li>
                <a href="/main" className="text-[#B8CFC9] hover:text-[#00EB79] transition-colors">
                  Workspace
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-5 text-white">
              Contact
            </h3>
            <ul className="space-y-3 text-sm text-[#B8CFC9]">
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#00EB79] shrink-0" />
                <span>hello@smartmeet.com</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#00EB79] shrink-0" />
                <span>+92-42-99231098</span>
              </li>
              <li className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#00EB79] shrink-0" />
                <span>PUCIT, Lahore, Pakistan</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#146B5C] flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-[#92B5AC] text-xs">
            &copy; {new Date().getFullYear()} SmartMeet. Enhanced &amp; maintained by Abdul Ahad.
          </p>
          <div className="flex space-x-6 text-xs">
            <a href="#contact" className="text-[#B8CFC9] hover:text-[#00EB79] transition-colors">
              Support
            </a>
            <a href="#features" className="text-[#B8CFC9] hover:text-[#00EB79] transition-colors">
              Capabilities
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
