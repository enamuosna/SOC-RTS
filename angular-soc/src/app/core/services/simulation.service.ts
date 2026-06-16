import { Injectable } from '@angular/core';
import { NetworkEventDto } from '../models/models';

const IT = ['10.10.0.10','10.10.0.11','10.10.0.20','10.10.0.21','10.10.0.50'];
const OT = ['10.20.0.10','10.20.0.11','10.20.0.20','10.20.0.30'];
const IT_NAMES: Record<string,string> = {
  '10.10.0.10':'PC-Journaliste-01','10.10.0.11':'PC-Journaliste-02',
  '10.10.0.20':'PC-Monteur-01','10.10.0.21':'PC-Monteur-02',
  '10.10.0.50':'Serveur-Fichiers-IT'
};
const OT_NAMES: Record<string,string> = {
  '10.20.0.10':'Serveur-Playout-01','10.20.0.11':'Serveur-Playout-02',
  '10.20.0.20':'Regie-Video-Principale','10.20.0.30':'Encodeur-NDI-01'
};

function rand(arr: string[]): string { return arr[Math.floor(Math.random()*arr.length)]; }
function randInt(lo: number, hi: number): number { return Math.floor(Math.random()*(hi-lo+1))+lo; }
function vlan(ip: string): string { return IT.includes(ip) ? 'IT' : 'OT'; }
function name(ip: string): string { return IT_NAMES[ip] || OT_NAMES[ip] || ip; }

@Injectable({ providedIn: 'root' })
export class SimulationService {

  /** Génère n événements de trafic normal heure h. */
  normalTraffic(h: number, n = 20): NetworkEventDto[] {
    return Array.from({ length: n }, () => {
      const r = Math.random();
      let src, dst, proto, port, bytes, dur;
      if (r < 0.30) {
        src='10.10.0.20'; dst='10.20.0.10'; proto='SMB'; port=445;
        bytes=randInt(1_000_000,800_000_000); dur=randInt(500,5000);
      } else if (r < 0.50) {
        src=rand(OT); dst=rand(OT); proto='NDI'; port=randInt(5960,7960);
        bytes=randInt(50_000_000,200_000_000); dur=randInt(1000,5000);
      } else if (r < 0.75) {
        src=rand(IT); dst='10.10.0.100'; proto='HTTP'; port=443;
        bytes=randInt(10_000,5_000_000); dur=randInt(50,2000);
      } else {
        src=rand(IT); dst='10.10.0.100'; proto='DNS'; port=53;
        bytes=randInt(100,500); dur=randInt(5,50);
      }
      return { srcIp:src,srcName:name(src),dstIp:dst,dstName:name(dst),
               protocol:proto,port,bytesSent:bytes,durationMs:dur,
               vlanSrc:vlan(src),vlanDst:vlan(dst),hour:h };
    });
  }

  /** Génère la séquence d'attaque ransomware complète. */
  attackSequence(): NetworkEventDto[] {
    const atk = '10.10.0.10';
    const tgt = '10.20.0.10';
    const events: NetworkEventDto[] = [];

    // Phase 1 : Port scan
    OT.forEach(ot => {
      [22,80,443,445,3389].forEach(p => {
        events.push({ srcIp:atk,srcName:name(atk),dstIp:ot,dstName:name(ot),
          protocol:'ICMP',port:p,bytesSent:randInt(32,128),durationMs:randInt(1,50),
          vlanSrc:'IT',vlanDst:'OT',hour:3,isAttack:true,attackType:'Port_Scan' });
      });
    });

    // Phase 2 : Brute-force RDP
    for (let i=0; i<50; i++) {
      events.push({ srcIp:atk,srcName:name(atk),dstIp:tgt,dstName:name(tgt),
        protocol:'RDP',port:3389,bytesSent:randInt(40_000,120_000),durationMs:randInt(200,800),
        vlanSrc:'IT',vlanDst:'OT',hour:3,isAttack:true,attackType:'RDP_BruteForce' });
    }

    // Phase 3 : Accès SMB
    for (let i=0; i<30; i++) {
      events.push({ srcIp:atk,srcName:name(atk),dstIp:tgt,dstName:name(tgt),
        protocol:'SMB',port:445,bytesSent:randInt(1_000,8_000),durationMs:randInt(100,400),
        vlanSrc:'IT',vlanDst:'OT',hour:3,isAttack:true,attackType:'SMB_AdminShares' });
    }

    return events;
  }
}
