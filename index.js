require("dotenv").config();

const fs = require("fs");
const path = require("path");

const {
    Client,
    GatewayIntentBits,
    Partials
} = require("discord.js");


// ==========================================
// CONFIG
// ==========================================

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;

const DUTY_CHANNEL_ID = "1543849467772665973";
const SETORAN_CHANNEL_ID = "1543849467772665975";
const ADMIN_CHANNEL_ID = "1543849468464599040";

const DATABASE_FILE = path.join(__dirname, "database.json");


// ==========================================
// DATABASE
// ==========================================

function loadDatabase() {

    if (!fs.existsSync(DATABASE_FILE)) {

        const data = {
            users: {}
        };

        fs.writeFileSync(
            DATABASE_FILE,
            JSON.stringify(data, null, 2)
        );

        return data;
    }

    try {

        const raw = fs.readFileSync(
            DATABASE_FILE,
            "utf8"
        );

        return JSON.parse(raw);

    } catch (error) {

        console.error("Database error:", error);

        return {
            users: {}
        };
    }
}


function saveDatabase() {

    fs.writeFileSync(
        DATABASE_FILE,
        JSON.stringify(database, null, 2)
    );
}


let database = loadDatabase();


// ==========================================
// DISCORD CLIENT
// ==========================================

const client = new Client({

    intents: [

        GatewayIntentBits.Guilds,

        GatewayIntentBits.GuildMessages,

        GatewayIntentBits.MessageContent

    ],

    partials: [
        Partials.Channel,
        Partials.Message
    ]

});


// ==========================================
// HELPER
// ==========================================

function getUser(user) {

    if (!database.users[user.id]) {

        database.users[user.id] = {

            id: user.id,

            username: user.username,

            lastDuty: null,

            lastSetoran: null,

            totalDuty: 0,

            totalSetoran: 0

        };

    }

    database.users[user.id].username = user.username;

    return database.users[user.id];
}


// ==========================================
// SAVE DUTY
// ==========================================

function saveDuty(message) {

    if (message.author.bot) return;

    const user = getUser(message.author);

    user.lastDuty = {

        timestamp: message.createdTimestamp,

        date: message.createdAt.toISOString(),

        messageId: message.id

    };

    user.totalDuty += 1;

    saveDatabase();

    console.log(
        `[DUTY] ${message.author.username} | ${message.createdAt}`
    );

}


// ==========================================
// SAVE SETORAN
// ==========================================

function saveSetoran(message) {

    if (message.author.bot) return;

    const user = getUser(message.author);

    user.lastSetoran = {

        timestamp: message.createdTimestamp,

        date: message.createdAt.toISOString(),

        messageId: message.id

    };

    user.totalSetoran += 1;

    saveDatabase();

    console.log(
        `[SETORAN] ${message.author.username} | ${message.createdAt}`
    );

}


// ==========================================
// MESSAGE DETECTOR
// ==========================================

client.on("messageCreate", async (message) => {

    try {

        if (message.author.bot) return;


        // DUTY CHANNEL
        if (message.channel.id === DUTY_CHANNEL_ID) {

            saveDuty(message);

            return;
        }


        // SETORAN CHANNEL
        if (message.channel.id === SETORAN_CHANNEL_ID) {

            saveSetoran(message);

            return;
        }


    } catch (error) {

        console.error(
            "ERROR membaca pesan:",
            error
        );

    }

});


// ==========================================
// SCAN CHANNEL
// ==========================================

async function scanChannel(channelId, type) {

    try {

        const channel = await client.channels.fetch(channelId);

        if (!channel) {

            console.log(
                `Channel ${type} tidak ditemukan`
            );

            return 0;
        }


        console.log(
            `Memulai scan ${type}...`
        );


        const messages = await channel.messages.fetch({

            limit: 100

        });


        let total = 0;


        for (const message of messages.values()) {

            if (message.author.bot) continue;


            if (type === "DUTY") {

                const user = getUser(message.author);

                if (
                    !user.lastDuty ||
                    message.createdTimestamp >
                    user.lastDuty.timestamp
                ) {

                    user.lastDuty = {

                        timestamp: message.createdTimestamp,

                        date: message.createdAt.toISOString(),

                        messageId: message.id

                    };

                }

            }


            if (type === "SETORAN") {

                const user = getUser(message.author);

                if (
                    !user.lastSetoran ||
                    message.createdTimestamp >
                    user.lastSetoran.timestamp
                ) {

                    user.lastSetoran = {

                        timestamp: message.createdTimestamp,

                        date: message.createdAt.toISOString(),

                        messageId: message.id

                    };

                }

            }


            total++;

        }


        saveDatabase();


        console.log(
            `SCAN ${type} SELESAI | ${total} pesan ditemukan`
        );


        return total;


    } catch (error) {

        console.error(

            `ERROR scan ${type}:`,

            error.message

        );

        return 0;

    }

}


// ==========================================
// BOT READY
// ==========================================

client.once("ready", async () => {

    console.log("");
    console.log("========================================");
    console.log("BOT BERHASIL ONLINE");
    console.log(`Nama Bot : ${client.user.tag}`);
    console.log(`Bot ID   : ${client.user.id}`);
    console.log("========================================");
    console.log("");


    console.log("MEMULAI SCAN CHANNEL...");


    const dutyTotal = await scanChannel(

        DUTY_CHANNEL_ID,

        "DUTY"

    );


    const setoranTotal = await scanChannel(

        SETORAN_CHANNEL_ID,

        "SETORAN"

    );


    console.log("");
    console.log("========================================");
    console.log("SCAN AWAL SELESAI");
    console.log(`Duty ditemukan    : ${dutyTotal}`);
    console.log(`Setoran ditemukan : ${setoranTotal}`);
    console.log("========================================");
    console.log("");

});


// ==========================================
// ERROR HANDLER
// ==========================================

client.on("error", (error) => {

    console.error(
        "DISCORD CLIENT ERROR:",
        error
    );

});


process.on("unhandledRejection", (error) => {

    console.error(
        "UNHANDLED ERROR:",
        error
    );

});


// ==========================================
// LOGIN
// ==========================================

if (!DISCORD_TOKEN) {

    console.error(
        "ERROR: DISCORD_TOKEN belum ditemukan di file .env"
    );

    process.exit(1);

}


client.login(DISCORD_TOKEN);