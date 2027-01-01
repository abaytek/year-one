import {
  Dumbbell,
  BookOpen,
  Flame,
  ShieldCheck,
  Sunrise,
  Smartphone,
  Code2,
  Wallet,
  Sparkles,
  Brain,
  Trophy,
  Zap,
  Target,
  HeartPulse,
  Compass,
} from "lucide-react";

export function ChallengeIcon({
  name,
  className,
}: {
  name?: string;
  className?: string;
}) {
  switch (name) {
    case "flame":
      return <Flame className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
    case "dumbbell":
      return <Dumbbell className={className} />;
    case "book":
      return <BookOpen className={className} />;
    case "sunrise":
      return <Sunrise className={className} />;
    case "smartphone_off":
      return <Smartphone className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "brain":
      return <Brain className={className} />;
    case "zap":
      return <Zap className={className} />;
    case "target":
      return <Target className={className} />;
    case "heart":
      return <HeartPulse className={className} />;
    case "compass":
      return <Compass className={className} />;
    default:
      return <Trophy className={className} />;
  }
}
