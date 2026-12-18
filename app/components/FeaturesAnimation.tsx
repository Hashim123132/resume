import { useEffect, useRef } from "react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { Badge } from "~/components/ui/badge"
import { X, Check } from "lucide-react"

const items = [
  { bad: "Low ATS Score", good: "ATS Optimized" },
  { bad: "Missing Keywords", good: "Keyword Rich" },
  { bad: "Weak Structure", good: "Strong Layout" },
]

export default function FeaturesAnimation() {
  const sectionRef = useRef<HTMLDivElement>(null)
  const badRef = useRef<HTMLImageElement>(null)
  const goodRef = useRef<HTMLImageElement>(null)
  const imagesLoaded = useRef(0)

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "center center",
          end: "+=6000",
          pin: true,
          scrub: true,
          anticipatePin: 1,
        },
      })

      if (!badRef.current || !goodRef.current) return

      tl.fromTo(
        "#feat-item-1 .feat-bad",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
        0
      )
      tl.fromTo(
        "#feat-item-2 .feat-bad",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
        0.5
      )
      tl.fromTo(
        "#feat-item-3 .feat-bad",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
        1.0
      )

      tl.to(
        badRef.current,
        { opacity: 0, filter: "blur(8px)", duration: 0.6, ease: "power2.inOut" },
        1.6
      )
      tl.fromTo(
        goodRef.current,
        { opacity: 0, filter: "blur(8px)" },
        { opacity: 1, filter: "blur(0px)", duration: 0.6, ease: "power2.inOut" },
        "<"
      )

      tl.to("#feat-item-1 .feat-bad", { opacity: 0, duration: 0.3, ease: "power2.out" }, 2.4)
      tl.fromTo(
        "#feat-item-1 .feat-good",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
        "<"
      )

      tl.to("#feat-item-2 .feat-bad", { opacity: 0, duration: 0.3, ease: "power2.out" }, 2.9)
      tl.fromTo(
        "#feat-item-2 .feat-good",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
        "<"
      )

      tl.to("#feat-item-3 .feat-bad", { opacity: 0, duration: 0.3, ease: "power2.out" }, 3.4)
      tl.fromTo(
        "#feat-item-3 .feat-good",
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" },
        "<"
      )
    }, sectionRef)

    requestAnimationFrame(() => ScrollTrigger.refresh())

    return () => ctx.revert()
  }, [])

  const handleImageLoad = () => {
    imagesLoaded.current += 1
    if (imagesLoaded.current === 2) {
      ScrollTrigger.refresh()
    }
  }

  return (
    <div ref={sectionRef}>
      <div className="flex flex-col md:flex-row items-center gap-10 md:gap-16 max-w-5xl mx-auto">
        <div className="w-full md:w-5/12 max-w-sm">
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl glass-card">
            <img
              ref={badRef}
              src="/resume1.webp"
              alt="Original resume"
              loading="lazy"
              onLoad={handleImageLoad}
              className="absolute inset-0 w-full h-full object-contain p-2"
            />
            <img
              ref={goodRef}
              src="/resume2.webp"
              alt="Optimized resume"
              loading="lazy"
              onLoad={handleImageLoad}
              className="absolute inset-0 w-full h-full object-contain p-2"
              style={{ filter: "blur(8px)", opacity: 0 }}
            />
          </div>
        </div>

        <div className="w-full md:w-7/12 space-y-4">
          {items.map((item, i) => (
            <div key={item.bad} id={`feat-item-${i + 1}`} className="relative">
              <div className="feat-bad opacity-0">
                <Badge
                  variant="outline"
                  className="flex items-center gap-4 p-4 w-full h-auto rounded-xl border-red-500/40 text-base font-semibold text-red-400 shadow-none"
                >
                  <span className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center shrink-0">
                    <X size={16} className="text-red-400" />
                  </span>
                  {item.bad}
                </Badge>
              </div>
              <div className="feat-good absolute inset-0 opacity-0">
                <Badge
                  variant="outline"
                  className="flex items-center gap-4 p-4 w-full h-auto rounded-xl border-emerald-500/40 text-base font-semibold text-emerald-400 shadow-none"
                >
                  <span className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <Check size={16} className="text-emerald-400" />
                  </span>
                  {item.good}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
