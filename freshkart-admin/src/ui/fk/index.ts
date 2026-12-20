'use client';
// One client boundary for the copied FreshKart components (they use hooks but carry no directive).
// The .jsx sources are untyped, so TypeScript would treat every destructured prop as required; `fk` loosens that.
import type { ComponentType } from 'react';
import * as commerce from './commerce.jsx';
import * as feedback from './feedback.jsx';
import * as flow from './flow.jsx';
import { Icon as RawIcon } from './Icon.jsx';
import * as primitives from './primitives.jsx';
import * as service from './service.jsx';

const fk = <T,>(c: T) => c as unknown as ComponentType<any>;

export const Icon = fk(RawIcon);
export const Button = fk(commerce.Button);
export const EmptyState = fk(feedback.EmptyState);
export const Skeleton = fk(feedback.Skeleton);
export const ToastHost = fk(feedback.ToastHost);
export const ConfirmDialog = fk(feedback.ConfirmDialog);
export const OrderTimeline = fk(flow.OrderTimeline);
export const ProduceArt = fk(primitives.ProduceArt);
export const Logo = fk(primitives.Logo);
export const IconButton = fk(primitives.IconButton);
export const Chip = fk(primitives.Chip);
export const TextField = fk(primitives.TextField);
export const Switch = fk(primitives.Switch);
export const Tabs = fk(primitives.Tabs);
export const ServiceBanner = fk(service.ServiceBanner);
