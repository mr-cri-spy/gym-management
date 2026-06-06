import { createApp } from './app.js';
import { JsonStore } from './store.js';

const port = process.env.PORT || 8080;
const store = new JsonStore();
const server = createApp(store);

server.listen(port, () => {
  console.log(`Gym management server running at http://localhost:${port}`);
});
