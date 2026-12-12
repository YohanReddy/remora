import React from "react";
import { AbsoluteFill, Audio, Series, staticFile } from "remotion";
import { Hook, Logo, Numbers, Source, Stale } from "./scenes-a";
import { Country, End, Globe, Mcp, Product, Punch } from "./scenes-b";
import timeline from "./timeline.json";

// Scene lengths live in timeline.json so scripts/music.mjs can put hits on the same cuts.
// Every length is a multiple of 15 frames: an eighth note at 120 BPM.
const COMPONENTS: Record<string, React.FC> = { Hook, Stale, Logo, Source, Numbers, Product, Country, Globe, Mcp, Punch, End };
const SCENES = timeline.scenes as [string, number][];

export const LAUNCH_FRAMES = SCENES.reduce((n, [, d]) => n + d, 0);

export const Launch: React.FC = () => (
  <AbsoluteFill style={{ background: "#0f1218" }}>
    <Audio src={staticFile("music.wav")} />
    <Series>
      {SCENES.map(([name, d]) => {
        const Scene = COMPONENTS[name];
        return (
          <Series.Sequence key={name} durationInFrames={d}>
            <Scene />
          </Series.Sequence>
        );
      })}
    </Series>
  </AbsoluteFill>
);
