import { getAddress, isAddress } from 'viem';
import algosdk from 'algosdk';
import { verifyAlgorand, verifyEvm } from './verify.js';

interface ChainSupport {
  isValidAddress(address: string): boolean;
  /** One spelling per wallet, so that one wallet is always one identity. */
  canonicalAddress(address: string): string;
  verify(address: string, message: string, signature: string): Promise<boolean> | boolean;
}

/** To support another chain, add one entry here. */
export const CHAINS = {
  evm: {
    isValidAddress: (address) => isAddress(address),
    canonicalAddress: (address) => getAddress(address),
    verify: verifyEvm,
  },
  algorand: {
    isValidAddress: (address) => algosdk.isValidAddress(address),
    canonicalAddress: (address) => address,
    verify: verifyAlgorand,
  },
} as const satisfies Record<string, ChainSupport>;

export type Chain = keyof typeof CHAINS;

export const CHAIN_NAMES = Object.keys(CHAINS) as [Chain, ...Chain[]];

export function isChain(value: unknown): value is Chain {
  return typeof value === 'string' && Object.hasOwn(CHAINS, value);
}
