const { ethers } = require("hardhat");
require("dotenv").config();

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contract with:", deployer.address);

  const royaltyReceiver = process.env.ROYALTY_RECEIVER;
  const royaltyFeeInBips = 500; // 5%
  const baseURI = "ipfs://YOUR_METADATA_CID/";

  const Contract = await ethers.getContractFactory("BetweenWorlds");
  const nft = await Contract.deploy(royaltyReceiver, royaltyFeeInBips, baseURI);

  await nft.deployed();
  console.log("BetweenWorlds deployed at:", nft.address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
