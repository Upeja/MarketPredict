import React, { useState } from "react";
import { testBackend } from "../services/api";

function Home() {
  const [msg, setMsg] = useState("");

  const check = async () => {
    const data = await testBackend();
    setMsg(JSON.stringify(data));
  };

  return (
    <div>
      <h1>MarketPredict Frontend</h1>
      <button onClick={check}>Test Backend</button>
      <p>{msg}</p>
    </div>
  );
}

export default Home;
