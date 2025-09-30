// DSA utilities for Availo
// - Haversine distance
// - PriorityQueue
// - Dijkstra (for completeness; simple nearest uses PQ by distance)
// - Greedy alternate slot suggestion

export function haversineKm(a, b){
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI/180;
  const dLon = (b.lng - a.lng) * Math.PI/180;
  const lat1 = a.lat * Math.PI/180;
  const lat2 = b.lat * Math.PI/180;
  const x = Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(x));
}

export class PriorityQueue{
  constructor(compare){
    this.data=[];
    this.compare=compare||((x,y)=>x<y);
  }
  push(item){ this.data.push(item); this._siftUp(this.data.length-1); }
  pop(){ if(this.size()===0) return undefined; const top=this.data[0]; const last=this.data.pop(); if(this.size()) { this.data[0]=last; this._siftDown(0);} return top; }
  size(){ return this.data.length; }
  _siftUp(i){ while(i>0){ const p=(i-1>>1); if(this.compare(this.data[i], this.data[p])){ [this.data[i], this.data[p]]=[this.data[p], this.data[i]]; i=p; } else break; } }
  _siftDown(i){ const n=this.size(); while(true){ let l=i*2+1, r=i*2+2, m=i; if(l<n && this.compare(this.data[l], this.data[m])) m=l; if(r<n && this.compare(this.data[r], this.data[m])) m=r; if(m!==i){ [this.data[i], this.data[m]]=[this.data[m], this.data[i]]; i=m; } else break; } }
}

export function nearestVehicles(user, vehicles, maxKm=2){
  // Score by distance + small penalty for wait mins
  const pq = new PriorityQueue((a,b)=>a.score<b.score);
  for(const v of vehicles){
    if(!v.available) continue;
    const d = haversineKm(user, v.location);
    if(d<=maxKm){
      const wait = v.nextAvailableMins || 0;
      const score = d + wait/100.0;
      pq.push({v, d, wait, score});
    }
  }
  const result=[]; while(pq.size() && result.length<10){
    const {v,d,wait,score}=pq.pop();
    result.push({...v, distanceKm:d, waitMins:wait, score});
  }
  return result;
}

export function dijkstra(graph, start){
  // graph: { nodeId: {neighborId:weight} }
  const dist={}, prev={}, visited={};
  for(const n in graph){ dist[n]=Infinity; prev[n]=null; }
  dist[start]=0;
  const pq=new PriorityQueue((a,b)=>a[1]<b[1]); // [node, dist]
  pq.push([start,0]);
  while(pq.size()){
    const [u,du]=pq.pop(); if(visited[u]) continue; visited[u]=true;
    for(const v in graph[u]){
      const alt = du + graph[u][v];
      if(alt < dist[v]){ dist[v]=alt; prev[v]=u; pq.push([v,alt]); }
    }
  }
  return {dist, prev};
}

export function suggestAlternateSlot(vehicle){
  // Greedy: if booked now, suggest earliest nextAvailableAt or +30m slot
  const now = new Date();
  const base = vehicle.nextAvailableAt ? new Date(vehicle.nextAvailableAt) : new Date(now.getTime()+30*60000);
  const slot = new Date(Math.max(base.getTime(), now.getTime()+15*60000));
  return slot;
}
