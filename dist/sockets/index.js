"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initSocketServer = exports.SocketServer = exports.socketServer = void 0;
const socket_server_1 = require("./socket.server");
Object.defineProperty(exports, "socketServer", { enumerable: true, get: function () { return socket_server_1.socketServer; } });
Object.defineProperty(exports, "SocketServer", { enumerable: true, get: function () { return socket_server_1.SocketServer; } });
const initSocketServer = (httpServer) => {
    return socket_server_1.socketServer.initialize(httpServer);
};
exports.initSocketServer = initSocketServer;
//# sourceMappingURL=index.js.map