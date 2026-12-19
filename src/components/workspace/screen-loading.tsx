export function ScreenLoading({property=false}:{property?:boolean}){
 return <div className="sw-loading" role="status" aria-live="polite">
   <div className="sw-loading-title">
     <span aria-hidden>{[12,22,16,29,21].map((h,i)=><i key={i} style={{height:h,animationDelay:i*110+'ms'}}/>)}</span>
     <div><strong>{property?'Comparing markets':'Finding stocks'}</strong>
       <p>{property?'Checking prices, rents and yields.':'Checking prices and matching your criteria.'}</p>
     </div>
   </div>
   <div aria-hidden className="br-grid">
     {[0,1,2,3,4,5].map(i=><div key={i} className="sw-placeholder">
       <div><b/><span/><span/></div><strong/><em/><div><span/><span/><span/></div>
     </div>)}
   </div>
 </div>
}
