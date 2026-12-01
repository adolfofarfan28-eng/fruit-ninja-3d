import type * as THREE from 'three';

export enum FruitType {
  Watermelon = 'watermelon',
  Orange = 'orange',
  Apple = 'apple',
  Banana = 'banana',
  Strawberry = 'strawberry',
  Pineapple = 'pineapple',
}

export interface FruitMetadata {
  type: FruitType;
  label: string;
  points: number;
  isSpecial?: boolean;
  hitRadius: number;
  juiceColor: number;
  accentColor: number;
  defaultScale: number;
}

export const FRUIT_CATALOG: Record<FruitType, FruitMetadata> = {
  [FruitType.Watermelon]: {
    type: FruitType.Watermelon,
    label: 'Sandía',
    points: 10,
    hitRadius: 0.78,
    juiceColor: 0xff3355,
    accentColor: 0x3c9933,
    defaultScale: 0.95,
  },
  [FruitType.Orange]: {
    type: FruitType.Orange,
    label: 'Naranja',
    points: 10,
    hitRadius: 0.58,
    juiceColor: 0xff7b00,
    accentColor: 0xff9f1c,
    defaultScale: 0.85,
  },
  [FruitType.Apple]: {
    type: FruitType.Apple,
    label: 'Manzana roja',
    points: 10,
    hitRadius: 0.62,
    juiceColor: 0xffe4b5,
    accentColor: 0xd91c2b,
    defaultScale: 0.92,
  },
  [FruitType.Banana]: {
    type: FruitType.Banana,
    label: 'Plátano',
    points: 10,
    hitRadius: 0.64,
    juiceColor: 0xfff08a,
    accentColor: 0xf8d21e,
    defaultScale: 1.1,
  },
  [FruitType.Strawberry]: {
    type: FruitType.Strawberry,
    label: 'Fresa',
    points: 20,
    isSpecial: true,
    hitRadius: 0.5,
    juiceColor: 0xff1e42,
    accentColor: 0xe0162b,
    defaultScale: 0.88,
  },
  [FruitType.Pineapple]: {
    type: FruitType.Pineapple,
    label: 'Piña',
    points: 30,
    isSpecial: true,
    hitRadius: 0.72,
    juiceColor: 0xffd028,
    accentColor: 0xe39a1e,
    defaultScale: 0.86,
  },
};

export interface ReusableFruitInstance {
  type: FruitType;
  metadata: FruitMetadata;
  group: THREE.Group;
  boundingCenter: THREE.Vector3;
  boundingRadius: number;
  resetTransform: () => void;
}

export interface ReusableFruitHalves {
  type: FruitType;
  metadata: FruitMetadata;
  topHalf: THREE.Group;
  bottomHalf: THREE.Group;
}

