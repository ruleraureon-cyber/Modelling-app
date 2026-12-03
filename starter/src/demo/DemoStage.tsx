"use client";
import { Stage } from "@/engine";
import { DemoObject } from "./DemoObject";

export function DemoStage() {
  return (
    <Stage
      Model={DemoObject}
      label="Interactive 3D demo object: a fictional lantern"
      poster={{ src: "/demo/poster.png", alt: "Still image of the demo object, a fictional lantern with a ceramic base, glass globe and brushed-metal cage.", width: 508, height: 690 }}
    />
  );
}
